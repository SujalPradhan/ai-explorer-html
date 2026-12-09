import { beforeEach, describe, expect, it } from "vitest";
import { CLIENT_ID, loadAppsScript } from "./support/apps-script-harness.js";

const QUIZ = "aix-2026-11-as1";
const GOOD = {
  "q-aix-as1-prompt": "Build me a habit tracker",
  "q-aix-as1-link": "https://ai.studio/apps/abc123",
  "q-aix-as1-image": "image:checked",
};
const FULL_SCORES = { "q-aix-as1-prompt": 1, "q-aix-as1-link": 1, "q-aix-as1-image": 1 };
const ADMIN = "chanda.akshayratna@straive.com";

let env;
beforeEach(() => {
  env = loadAppsScript();
});

const submit = (token, extra = {}) =>
  env.call("submit", { idToken: token, quiz: QUIZ, answers: GOOD, scores: FULL_SCORES, ...extra });

describe("submit", () => {
  it("stores a valid submission as one row", () => {
    const token = env.issueToken("Learner@Example.com");
    const receipt = submit(token);
    expect(receipt).toMatchObject({ data: "Submitted", total: 3, max: 3 });
    expect(env.state.rows).toHaveLength(1);
    const [time, email, quiz, score, max, answers] = env.state.rows[0];
    expect(time).toBeInstanceOf(Date);
    expect([email, quiz, score, max]).toEqual(["learner@example.com", QUIZ, 3, 3]);
    expect(JSON.parse(answers)).toEqual(GOOD);
    expect(env.state.locks).toEqual({ waited: 1, released: 1 });
    expect(env.state.appendedWhileLocked).toEqual([true]);
  });

  it("rejects a second submission from the same email and quiz", () => {
    const token = env.issueToken("a@example.com");
    expect(submit(token).data).toBe("Submitted");
    const again = submit(token);
    expect(again.code).toBe("DUPLICATE");
    expect(again.error).toBe("AS1 is already submitted. You can't resubmit.");
    expect(env.state.rows).toHaveLength(1);
    expect(env.state.locks.released).toBe(env.state.locks.waited);
  });

  it("lets another learner and another quiz submit", () => {
    expect(submit(env.issueToken("a@example.com")).data).toBe("Submitted");
    expect(submit(env.issueToken("b@example.com")).data).toBe("Submitted");
    env.state.now = Date.parse("2026-12-10T12:00:00+05:30");
    const as2 = env.call("submit", {
      idToken: env.issueToken("a@example.com"),
      quiz: "aix-2026-11-as2",
      answers: {
        "q-aix-as2-prompt": "p",
        "q-aix-as2-link": "https://notebooklm.google.com/notebook/xyz",
        "q-aix-as2-deck": "https://docs.google.com/presentation/d/1",
      },
    });
    expect(as2.data).toBe("Submitted");
    expect(env.state.rows).toHaveLength(3);
  });

  it("lets an admin submit again", () => {
    const token = env.issueToken(ADMIN);
    expect(submit(token).data).toBe("Submitted");
    expect(submit(token).data).toBe("Submitted");
    expect(env.state.rows).toHaveLength(2);
  });

  it("rejects an unknown or invalid token", () => {
    expect(submit("not-a-token").code).toBe("AUTH");
    expect(submit("").code).toBe("AUTH");
    expect(env.call("submit", { quiz: QUIZ, answers: GOOD }).code).toBe("AUTH");
    expect(env.state.rows).toHaveLength(0);
  });

  it("rejects a token issued for another client id", () => {
    const token = env.issueToken("a@example.com", { aud: "someone-elses-client.apps.googleusercontent.com" });
    expect(submit(token).code).toBe("AUTH");
    expect(env.state.rows).toHaveLength(0);
  });

  it("rejects unverified emails, expired tokens and foreign issuers", () => {
    expect(submit(env.issueToken("a@example.com", { email_verified: "false" })).code).toBe("AUTH");
    expect(submit(env.issueToken("a@example.com", { exp: String(Math.floor(env.state.now / 1000) - 5) })).code).toBe("AUTH");
    expect(submit(env.issueToken("a@example.com", { iss: "https://evil.example" })).code).toBe("AUTH");
    expect(env.state.rows).toHaveLength(0);
  });

  it("sends the token to Google's tokeninfo endpoint", () => {
    submit(env.issueToken("a@example.com"));
    expect(env.state.fetches[0]).toMatch(/^https:\/\/oauth2\.googleapis\.com\/tokeninfo\?id_token=/);
    expect(CLIENT_ID).toMatch(/\.apps\.googleusercontent\.com$/);
  });

  it("rejects submissions before the window opens and after the deadline", () => {
    const token = env.issueToken("a@example.com");
    env.state.now = Date.parse("2026-12-08T23:59:00+05:30");
    expect(submit(token).code).toBe("WINDOW");
    env.state.now = Date.parse("2027-01-01T00:05:00+05:30");
    expect(submit(token).code).toBe("WINDOW");
    expect(env.state.rows).toHaveLength(0);
  });

  it("accepts a submission inside the two minute grace period after the deadline", () => {
    const token = env.issueToken("a@example.com");
    env.state.now = Date.parse("2026-12-31T23:59:59+05:30") + 60_000;
    expect(submit(token).data).toBe("Submitted");
  });

  it("lets an admin submit outside the window", () => {
    env.state.now = Date.parse("2026-12-08T10:00:00+05:30");
    expect(submit(env.issueToken(ADMIN)).data).toBe("Submitted");
  });

  it("recomputes a tampered score instead of trusting the client", () => {
    env.state.now = Date.parse("2026-12-10T12:00:00+05:30");
    const real = env.call("submit", {
      idToken: env.issueToken("a@example.com"),
      quiz: "aix-2026-11-as4",
      answers: { "q-aix-as4-link": "not a link" },
      scores: { "q-aix-as4-link": 1 },
      total: 1,
      max: 1,
    });
    expect(real).toMatchObject({ total: 0, max: 1, scores: { "q-aix-as4-link": 0 } });
    expect(real.adjustments).toEqual({ "q-aix-as4-link": { checked: 1, saved: 0 } });
    expect(env.state.rows[0][3]).toBe(0);
  });

  it("zeroes a bad link on a multi-save exam and keeps the good answers", () => {
    env.state.now = Date.parse("2026-12-10T12:00:00+05:30");
    const token = env.issueToken("a@example.com");
    const bad = env.call("submit", {
      idToken: token,
      quiz: "aix-2026-11-as4",
      answers: { "q-aix-as4-link": "http://insecure.example.com/x" },
      scores: { "q-aix-as4-link": 1 },
    });
    expect(bad.total).toBe(0);
    expect(bad.zeroed["q-aix-as4-link"]).toBe("Enter a full link that starts with https://");
    const good = env.call("submit", {
      idToken: token,
      quiz: "aix-2026-11-as4",
      answers: { "q-aix-as4-link": "https://github.com/me/repo" },
      scores: { "q-aix-as4-link": 1 },
    });
    expect(good.total).toBe(1);
    expect(env.state.rows.map((row) => row[3])).toEqual([0, 1]);
  });

  it("refuses an incomplete single-submission exam and stores nothing", () => {
    const token = env.issueToken("a@example.com");
    const result = submit(token, { answers: { ...GOOD, "q-aix-as1-link": "https://example.com/not-ai-studio" }, scores: FULL_SCORES });
    expect(result).toEqual({ error: "Complete all questions before submitting.", code: "INCOMPLETE" });
    expect(env.state.rows).toHaveLength(0);
    expect(submit(token).data).toBe("Submitted");
  });

  it("rejects an AI Studio link from the wrong host, a raw image or an empty prompt", () => {
    const token = env.issueToken("a@example.com");
    for (const bad of [
      { "q-aix-as1-link": "https://ai.studio.evil.example/apps/abc" },
      { "q-aix-as1-link": "https://ai.studio/apps/" },
      { "q-aix-as1-image": "data:image/png;base64,AAAA" },
      { "q-aix-as1-prompt": "   " },
    ]) {
      expect(submit(token, { answers: { ...GOOD, ...bad } }).code, JSON.stringify(bad)).toBe("INCOMPLETE");
    }
    expect(env.state.rows).toHaveLength(0);
  });

  it("rejects an unknown exam and ignores unknown answer keys", () => {
    const token = env.issueToken("a@example.com");
    expect(env.call("submit", { idToken: token, quiz: "nope", answers: {} }).code).toBe("BAD_REQUEST");
    submit(token, { answers: { ...GOOD, "q-extra": "x".repeat(100) } });
    expect(JSON.parse(env.state.rows[0][5])).toEqual(GOOD);
  });

  it("does not allow submit over GET", () => {
    const token = env.issueToken("a@example.com");
    expect(env.call("submit", { idToken: token, quiz: QUIZ }, "GET").code).toBe("BAD_REQUEST");
  });
});

describe("status and scores", () => {
  it("returns only the caller's own rows for a quiz, with answers", () => {
    const a = env.issueToken("a@example.com");
    submit(a);
    submit(env.issueToken("b@example.com"));
    const status = env.call("status", { idToken: a, quiz: QUIZ });
    expect(status.data).toHaveLength(1);
    expect(status.data[0]).toMatchObject({ email: "a@example.com", quiz: QUIZ, total: 3, max: 3 });
    expect(status.data[0].result.answers).toEqual(GOOD);
    expect(typeof status.data[0].time).toBe("number");
    expect(env.call("status", { idToken: env.issueToken("c@example.com"), quiz: QUIZ }).data).toEqual([]);
  });

  it("works over GET and needs a valid token", () => {
    const a = env.issueToken("a@example.com");
    submit(a);
    expect(env.call("status", { idToken: a, quiz: QUIZ }, "GET").data).toHaveLength(1);
    expect(env.call("status", { idToken: "bad", quiz: QUIZ }, "GET").code).toBe("AUTH");
    expect(env.call("scores", { idToken: "bad" }, "GET").code).toBe("AUTH");
  });

  it("lists the caller's scores across quizzes, newest first, and nobody else's", () => {
    const a = env.issueToken("a@example.com");
    submit(a);
    env.state.now = Date.parse("2026-12-11T12:00:00+05:30");
    env.call("submit", { idToken: a, quiz: "aix-2026-11-as4", answers: { "q-aix-as4-link": "https://github.com/x/y" } });
    env.call("submit", { idToken: env.issueToken("b@example.com"), quiz: "aix-2026-11-as4", answers: { "q-aix-as4-link": "https://github.com/z/z" } });
    const { data } = env.call("scores", { idToken: a });
    expect(data.map((row) => [row.quiz, row.total, row.max])).toEqual([
      ["aix-2026-11-as4", 1, 1],
      [QUIZ, 3, 3],
    ]);
    expect(data[0].time).toBeGreaterThan(data[1].time);
    expect(data.every((row) => !("email" in row))).toBe(true);
  });

  it("uses the SHEET_ID script property when set", () => {
    env.state.sheetId = "sheet-123";
    submit(env.issueToken("a@example.com"));
    expect(env.state.openedId).toBe("sheet-123");
  });
});

describe("requests", () => {
  it("rejects malformed bodies and unknown actions", () => {
    expect(env.api.doPost({ postData: { contents: "not json" } }).getContent()).toContain("BAD_REQUEST");
    expect(env.call("explode", {}).code).toBe("BAD_REQUEST");
    expect(env.call("ping").data).toBe("ok");
  });
});
