import assert from "node:assert/strict";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";
import { startMockAppsScript } from "./mock-apps-script.mjs";
import { startStaticServer } from "./serve.mjs";

const CLIENT_ID = "1028298736805-q3sc9fp5n0vfr4beehrrs0tads5m230c.apps.googleusercontent.com";
const FAKE_NOW = Date.parse("2026-11-18T12:00:00+05:30");
const APP_ID = "1QFkOYBcH3-2fp3mFI874jLjQ80J1dDBi";
const LINK = `https://aistudio.google.com/apps/drive/${APP_ID}`;
const QUIZ = "aix-2026-11-as1";
const shotDir = process.env.SCREENSHOT_DIR;
if (shotDir) mkdirSync(shotDir, { recursive: true });

const findChromium = () => {
  if (process.env.PW_CHROMIUM) return process.env.PW_CHROMIUM;
  const base = join(homedir(), "Library/Caches/ms-playwright");
  for (const dir of ["chromium_headless_shell-1255"]) {
    const exe = join(base, dir, "chrome-headless-shell-mac-arm64/chrome-headless-shell");
    if (existsSync(exe)) return exe;
  }
  return undefined;
};

const b64url = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const credentialFor = (email) =>
  `${b64url({ alg: "RS256", typ: "JWT" })}.${b64url({
    iss: "https://accounts.google.com",
    aud: CLIENT_ID,
    email,
    email_verified: true,
    name: "Test Learner",
    iat: Math.floor(FAKE_NOW / 1000),
    exp: Math.floor(FAKE_NOW / 1000) + 3600,
  })}.sig`;

const GOOGLE_STUB = `window.google = { accounts: { id: {
  initialize(options) { window.__gsi = options; },
  renderButton(el) {
    const button = document.createElement("button");
    button.id = "stub-google-signin";
    button.textContent = "Sign in with Google";
    button.onclick = () => window.__gsi.callback({ credential: window.__credential });
    el.append(button);
  },
  prompt() {},
} } };`;

const CLOCK_SCRIPT = `(() => {
  const RealDate = Date, offset = ${FAKE_NOW} - RealDate.now();
  class FakeDate extends RealDate {
    constructor(...args) { super(...(args.length ? args : [RealDate.now() + offset])); }
    static now() { return RealDate.now() + offset; }
  }
  window.Date = FakeDate;
})();`;

const results = [];
const step = async (name, fn) => {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`PASS ${name}`);
  } catch (error) {
    results.push({ name, ok: false, error });
    console.log(`FAIL ${name}\n     ${String(error.message).split("\n").slice(0, 6).join("\n     ")}`);
  }
};

const site = await startStaticServer();
const mock = await startMockAppsScript({ now: FAKE_NOW });
const base = `http://127.0.0.1:${site.port}${site.prefix}`;
const browser = await chromium.launch({ executablePath: findChromium() });

async function newPage({ configured, email, viewport = { width: 1280, height: 900 } } = {}) {
  const context = await browser.newContext({ viewport });
  await context.addInitScript(CLOCK_SCRIPT);
  if (email) await context.addInitScript(`window.__credential = ${JSON.stringify(credentialFor(email))};`);
  await context.route("https://accounts.google.com/gsi/client", (route) =>
    route.fulfill({ contentType: "text/javascript", body: GOOGLE_STUB })
  );
  await context.route(`${base}config.js`, (route) =>
    route.fulfill({
      contentType: "text/javascript",
      body: `window.AIX_CONFIG = ${JSON.stringify({
        GOOGLE_CLIENT_ID: CLIENT_ID,
        APPS_SCRIPT_URL: configured ? mock.url : "https://script.google.com/macros/s/REPLACE_WITH_DEPLOYMENT_ID/exec",
      })};`,
    })
  );
  const page = await context.newPage();
  const stray = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.hostname === "127.0.0.1" && url.port === String(site.port) && !url.pathname.startsWith(site.prefix)) {
      stray.push(request.url());
    }
  });
  page.on("dialog", (dialog) => dialog.accept());
  page.stray = stray;
  page.consoleErrors = [];
  page.on("pageerror", (error) => page.consoleErrors.push(String(error)));
  return page;
}

const signIn = async (page, email) => {
  mock.env.issueToken(email, {}, credentialFor(email));
  await page.click("#stub-google-signin");
  await page.waitForSelector("#logged-in-email");
};

const shot = async (page, name, options = {}) => {
  if (shotDir) await page.screenshot({ path: join(shotDir, name), ...options });
};

const makeScreenshotPng = async () => {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.setContent(`<body style="margin:0;font-family:Helvetica,Arial,sans-serif">
    <div style="height:96px;background:#e8eaed;display:flex;align-items:center;padding:0 40px">
      <span style="background:#fff;border-radius:40px;padding:12px 28px;font-size:34px;color:#202124">aistudio.google.com/apps/drive/${APP_ID}</span>
    </div>
    <div style="padding:60px;font-size:40px">My AI Studio app preview</div></body>`);
  const png = await page.screenshot();
  await context.close();
  return png;
};

try {
  await step("home page loads under the sub-path and the sidebar navigates", async () => {
    const page = await newPage();
    await page.goto(base);
    await page.waitForSelector(".markdown-section h1");
    await page.waitForSelector(".sidebar-nav a");
    await shot(page, "022-home.png");
    await page.click('.sidebar-nav a:has-text("Day 1")');
    await page.waitForFunction(() => location.hash === "#/day-1");
    await page.waitForSelector('.markdown-section a.button');
    assert.match(await page.textContent(".markdown-section h1"), /.+/);
    assert.deepEqual(page.stray, []);
    assert.deepEqual(page.consoleErrors, []);
    await page.context().close();
  });

  await step("Take assessment button and short link reach the AS1 exam page", async () => {
    const page = await newPage();
    await page.goto(`${base}#/day-1`);
    await page.waitForSelector("a.button");
    assert.equal(await page.getAttribute("a.button", "href"), "as1/");
    const [popup] = await Promise.all([page.context().waitForEvent("page"), page.click("a.button")]);
    await popup.waitForURL(`${base}${QUIZ}/`);
    await popup.waitForSelector("#stub-google-signin");
    assert.equal(await popup.title(), "AS1: Vibe coding");
    const response = await page.goto(`${base}p1/?x=1`);
    await page.waitForURL(`${base}aix-2026-11-p1/?x=1`);
    assert.equal(response.status(), 200);
    await page.waitForFunction(() => document.title === "P1: Project");
    assert.deepEqual(page.stray, []);
    await page.context().close();
  });

  await step("unconfigured: exam shows 'Submissions not configured yet' and checks still work", async () => {
    const page = await newPage({ email: "learner@example.com" });
    await page.goto(`${base}${QUIZ}/`);
    await signIn(page, "learner@example.com");
    await page.waitForLoadState("networkidle");
    await page.reload();
    await page.waitForSelector("#notification .alert-warning");
    assert.match(await page.textContent("#notification"), /Submissions not configured yet/);
    await page.fill('[name="q-aix-as1-prompt"]', "A prompt");
    await page.click('.check-answer[data-question="q-aix-as1-prompt"]');
    await page.waitForSelector('[data-question="q-aix-as1-prompt"].solved');
    await shot(page, "022-as1-unconfigured.png");
    assert.equal(mock.requests.length, 0);
    await page.context().close();
  });

  const learner = "learner@example.com";
  const png = await makeScreenshotPng();
  let page;

  await step("AS1: sign in, fill answers, upload screenshot, Check all", async () => {
    page = await newPage({ configured: true, email: learner });
    await page.goto(`${base}${QUIZ}/`);
    await signIn(page, learner);
    await page.reload();
    await page.waitForSelector('[name="q-aix-as1-prompt"]');
    await page.waitForFunction(() => document.querySelector("#notification")?.children.length === 0
      && !document.querySelector("#notification .spinner-border"));
    assert.equal(await page.locator("#navbar .save-action").isDisabled(), true, "Submit gated before checks");
    await page.fill('[name="q-aix-as1-prompt"]', "Build a habit tracker app with streaks and reminders.");
    await page.fill('[name="q-aix-as1-link"]', LINK);
    await page.setInputFiles("#q-aix-as1-image-file", { name: "shot.png", mimeType: "image/png", buffer: png });
    await page.waitForFunction(
      () => /Screenshot matches your link/.test(document.querySelector('[data-question="q-aix-as1-image"] .upload-status').textContent),
      null,
      { timeout: 120000 },
    );
    await page.click("#navbar .check-action");
    await page.waitForFunction(() => document.querySelectorAll("details.solved").length === 3, null, { timeout: 30000 });
    await page.waitForFunction(() => !document.querySelector("#navbar .save-action").disabled);
    await page.waitForFunction(() => document.querySelector("#navbar .check-action").textContent.trim() === "Check all");
    assert.match(await page.textContent("#score"), /Checked: 3 \/ 3/);
    for (const details of await page.locator("details[data-question]").all()) {
      await details.evaluate((el) => (el.open = true));
    }
    await shot(page, "022-as1-before-submit.png", { fullPage: true });
  });

  await step("AS1: Submit stores one row without the screenshot", async () => {
    mock.options.staleStatus = true;
    await page.click("#navbar .save-action");
    await page.waitForSelector("#notification .alert-success h4:has-text('Submitted on')", { timeout: 30000 });
    await page.waitForFunction(() => document.querySelector("#saved-score").textContent.includes("3 / 3"));
    await page.waitForTimeout(2500);
    assert.match(await page.textContent("#notification"), /Submitted on/, "notice survives a stale status read");
    assert.equal(await page.locator("#notification .spinner-border").count(), 0, "no spinner left in the notice area");
    assert.match(await page.textContent("#saved-score"), /Saved: 3 \/ 3/);
    mock.options.staleStatus = false;
    assert.equal(mock.env.state.rows.length, 1);
    const [, email, quiz, score, max, answers] = mock.env.state.rows[0];
    assert.deepEqual([email, quiz, score, max], [learner, QUIZ, 3, 3]);
    const stored = JSON.parse(answers);
    assert.equal(stored["q-aix-as1-image"], "image:checked");
    assert.equal(stored["q-aix-as1-link"], LINK);
    const submit = mock.requests.find((r) => r.body.includes('"action":"submit"'));
    assert.equal(submit.method, "POST");
    assert.match(submit.contentType, /^text\/plain/);
    assert.ok(!submit.body.includes("data:image"), "no image bytes sent");
    assert.ok(submit.body.length < 3000, `submit body is small (${submit.body.length} bytes)`);
    await page.waitForFunction(() => document.querySelector("#saved-score").textContent.includes("3 / 3"));
    assert.equal(await page.locator("#navbar .save-action").isDisabled(), true);
    await shot(page, "022-as1-after-submit.png", { fullPage: true });
  });

  await step("AS1: reload shows it as submitted and locked", async () => {
    await page.reload();
    await page.waitForSelector("#notification h4:has-text('Submitted on')");
    assert.match(await page.textContent("#notification"), /You can't resubmit/);
    assert.match(await page.textContent("#notification"), /Score: 3 \/ 3/);
    assert.equal(await page.locator("details.solved .solved-badge:not(.d-none)").count(), 3);
    assert.match(await page.textContent("#score"), /Checked: 3 \/ 3/);
    assert.equal(await page.locator("#navbar .save-action").isDisabled(), true);
    assert.equal(await page.inputValue('[name="q-aix-as1-link"]'), LINK);
    assert.equal(await page.locator('[name="q-aix-as1-link"]').isDisabled(), true);
    assert.match(await page.textContent("#saved-score"), /3 \/ 3/);
    assert.equal(mock.env.state.rows.length, 1);
  });

  await step("AS1: a second submission is rejected by the server", async () => {
    const token = credentialFor(learner);
    const answers = JSON.parse(mock.env.state.rows[0][5]);
    const reply = await page.evaluate(async ({ url, token, answers, quiz }) => {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "submit", idToken: token, quiz, answers }),
      });
      return response.json();
    }, { url: mock.url, token, answers, quiz: QUIZ });
    assert.equal(reply.code, "DUPLICATE");
    assert.equal(mock.env.state.rows.length, 1);
  });

  await step("AS1: a fresh browser session for the same learner also sees it submitted", async () => {
    const other = await newPage({ configured: true, email: learner });
    await other.goto(`${base}${QUIZ}/`);
    await signIn(other, learner);
    await other.reload();
    await other.waitForSelector("#notification h4:has-text('Submitted on')");
    assert.equal(await other.locator("#navbar .save-action").isDisabled(), true);
    await other.context().close();
  });

  await step("AS1 admin: reload shows the latest submission with its score and answers", async () => {
    const admin = await newPage({ configured: true, email: "pradhansujal23@gmail.com" });
    await admin.goto(`${base}aix-2026-11-as1/`);
    await signIn(admin, "pradhansujal23@gmail.com");
    await admin.reload();
    await admin.waitForSelector('[name="q-aix-as1-link"]');
    const answers = JSON.parse(mock.env.state.rows[0][5]);
    const token = credentialFor("pradhansujal23@gmail.com");
    const reply = await admin.evaluate(async ({ url, token, answers, quiz }) => {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ action: "submit", idToken: token, quiz, answers }),
      });
      return response.json();
    }, { url: mock.url, token, answers, quiz: QUIZ });
    assert.equal(reply.data, "Submitted");
    await admin.reload();
    await admin.waitForSelector("#notification h4:has-text('Submitted on')", { timeout: 30000 });
    assert.match(await admin.textContent("#notification"), /Score: 3 \/ 3/);
    assert.equal(await admin.inputValue('[name="q-aix-as1-link"]'), LINK);
    await admin.context().close();
  });

  await step("P1 (multi-save): Save shows Recent saves immediately, without reload", async () => {
    const admin = await newPage({ configured: true, email: "pradhansujal23@gmail.com" });
    await admin.goto(`${base}aix-2026-11-p1/`);
    await signIn(admin, "pradhansujal23@gmail.com");
    await admin.reload();
    await admin.waitForSelector('[name="q-aix-p1-link"]');
    await admin.waitForFunction(() => !document.querySelector("#notification .spinner-border"));
    await admin.fill('[name="q-aix-p1-link"]', "https://example.com/project");
    await admin.click("#navbar .check-action");
    await admin.waitForFunction(() => !document.querySelector("#navbar .save-action").disabled);
    mock.options.staleStatus = true;
    await admin.click("#navbar .save-action");
    await admin.waitForSelector("#notification .alert-success h4:has-text('Recent saves')", { timeout: 30000 });
    await admin.waitForTimeout(2500);
    assert.match(await admin.textContent("#notification"), /Score: 1 \/ 1, saved/);
    assert.match(await admin.textContent("#notification"), /latest, this counts/);
    assert.equal(await admin.locator("#notification .spinner-border").count(), 0);
    assert.match(await admin.textContent("#saved-score"), /Saved: 1 \/ 1/);
    mock.options.staleStatus = false;
    await admin.context().close();
  });

  await step("real OCR on the real AI Studio window screenshot: right id matches, wrong id refused", async () => {
    const real = readFileSync(join(homedir(), "AI-Explorer/Module-1/real/aistudio-app-window.png"));
    const REAL_LINK = "https://aistudio.google.com/apps/2aeba2cd-d87f-42b0-a054-a92f1fcd37a3";
    const WRONG_LINK = "https://aistudio.google.com/apps/9f1c7b3e-41aa-4c5d-8e02-6b7d3a55c0de";
    const upload = async (link) => {
      const other = await newPage({ configured: true, email: "ocr@example.com" });
      await other.goto(`${base}${QUIZ}/`);
      await signIn(other, "ocr@example.com");
      await other.reload();
      await other.waitForSelector('[name="q-aix-as1-link"]');
      await other.fill('[name="q-aix-as1-link"]', link);
      await other.setInputFiles("#q-aix-as1-image-file", { name: "real.png", mimeType: "image/png", buffer: real });
      await other.waitForFunction(
        () => /^(Ready|We couldn't)/.test(document.querySelector('[data-question="q-aix-as1-image"] .upload-status').textContent),
        null,
        { timeout: 120000 },
      );
      const status = await other.textContent('[data-question="q-aix-as1-image"] .upload-status');
      const kind = await other.getAttribute('[data-question="q-aix-as1-image"] .upload-status', "class");
      await other.context().close();
      return { status: status.trim(), kind };
    };
    const right = await upload(REAL_LINK);
    console.log(`     right id: ${right.status}`);
    assert.match(right.status, /Screenshot matches your link/);
    assert.match(right.kind, /text-success/);
    const wrong = await upload(WRONG_LINK);
    console.log(`     wrong id: ${wrong.status}`);
    assert.doesNotMatch(wrong.status, /Screenshot matches your link/);
    assert.match(wrong.kind, /text-danger/);
  });

  await step("score page lists the learner's own scores", async () => {
    await page.goto(`${base}score.html`);
    await page.waitForSelector("#score-table table");
    const text = await page.textContent("#score-table");
    assert.match(text, /aix-2026-11-as1/);
    assert.match(text, /3 \/ 3/);
    assert.equal(await page.getAttribute("#score-table a", "href"), `./${QUIZ}/`);
    await shot(page, "022-scores.png");
    assert.deepEqual(page.stray, []);
  });

  await step("theme toggle switches the page theme", async () => {
    await page.goto(`${base}${QUIZ}/`);
    const before = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
    await page.click("#theme-toggle");
    const after = await page.evaluate(() => document.documentElement.getAttribute("data-theme"));
    assert.notEqual(before, after);
  });

  await step("no request left the sub-path and no page errors", async () => {
    assert.deepEqual(page.stray, []);
    assert.deepEqual(page.consoleErrors, []);
  });

  await step("expired sign-in is dropped and the sign-in button returns", async () => {
    const expired = await newPage({ configured: true });
    await expired.addInitScript(`localStorage.setItem("user", JSON.stringify({ email: "old@example.com", exp: 1, idToken: "x" }));`);
    await expired.goto(`${base}${QUIZ}/`);
    await expired.waitForSelector("#stub-google-signin");
    await expired.context().close();
  });
} finally {
  await browser.close();
  site.server.close();
  mock.server.close();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} e2e steps passed`);
process.exit(failed.length ? 1 : 0);
