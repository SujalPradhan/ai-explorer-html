import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compileExamMetadata } from "../scripts/generate-info.js";
import { isAdmin } from "../src/admins.js";
import * as rules from "../src/aix-link-rules.js";
import { loadAppsScript } from "./support/apps-script-harness.js";

const { api } = loadAppsScript();

const hosts = [
  "ai.studio", "AI.STUDIO", "aistudio.google.com", "notebooklm.google.com", "notebook.google.com", "ai.studio.evil.com",
  "evil.com", "localhost", "a b.com", "docs.google.com", "ai.studio:443", "ai.studio:99999", "ai.studio:", "user@ai.studio",
  "user:pw@ai.studio", "", "ai.studio.", "exa<mple.com",
];
const paths = [
  "", "/", "/apps", "/apps/", "/apps//", "/apps/abc", "/apps/abc/", "/apps/a/b", "/apps/%20", "/apps/./", "/apps/../apps/x",
  "/apps/x/..", "/apps/x/../y", "/apps/%2e%2e/x", "/APPS/abc", "/notebook/xyz", "/notebook/", "/notebook//x", "/x/../notebook/n",
  "\\apps\\abc", "/apps/abc?x=1", "/apps/abc#frag", "?x=/apps/abc", "#/apps/abc",
];
const schemes = ["https://", "http://", "HTTPS://", "https:", "https:///", "ftp://", "https:\\\\", ""];
const wraps = [(v) => v, (v) => ` ${v} `, (v) => `\t${v}\n`];

const corpus = [];
for (const scheme of schemes) for (const host of hosts) for (const path of paths) corpus.push(`${scheme}${host}${path}`);
corpus.push("", null, undefined, 42, "not a url", "https://", "https://.", "https://a.b", "javascript:alert(1)", "https://ai.studio/apps/abc\nxyz");
const inputs = corpus.flatMap((value) => (typeof value === "string" ? wraps.map((wrap) => wrap(value)) : [value]));

describe("Code.gs rules match src/aix-link-rules.js", () => {
  const pairs = [
    ["checkHttpsLink", rules.checkHttpsLink],
    ["checkAiStudioLink", rules.checkAiStudioLink],
    ["checkNotebookLmLink", rules.checkNotebookLmLink],
    ["checkPrompt", rules.checkPrompt],
  ];
  for (const [name, reference] of pairs) {
    it(`${name} agrees on ${inputs.length} inputs`, () => {
      const mismatches = inputs.filter((input) => api[name](input) !== reference(input));
      expect(mismatches.slice(0, 10)).toEqual([]);
      const accepted = inputs.filter((input) => reference(input) === "").length;
      expect(accepted).toBeGreaterThan(5);
      expect(accepted).toBeLessThan(inputs.length);
    });
  }

  it("checkPrompt agrees at the length limit", () => {
    for (const length of [0, 1, 9999, 10000, 10001, 50000]) {
      const value = "x".repeat(length);
      expect(api.checkPrompt(value), String(length)).toBe(rules.checkPrompt(value));
    }
    expect(api.checkPrompt("  \n\t ")).toBe(rules.checkPrompt("  \n\t "));
  });
});

describe("Code.gs exam table matches the client exams", async () => {
  const { compiled } = await compileExamMetadata(new URL("../src", import.meta.url).pathname);
  const ids = Object.keys(compiled).map((name) => name.slice(5));

  it("covers exactly the exams the client builds", () => {
    expect(Object.keys(api.EXAMS).sort()).toEqual(ids.sort());
  });

  for (const id of ids) {
    it(`${id}: title, window, single-submission and weights match`, () => {
      const client = compiled[`exam-${id}`];
      const server = api.EXAMS[id];
      expect(server.title).toBe(client.title);
      expect(Date.parse(server.start)).toBe(Date.parse(client.start));
      expect(Date.parse(server.end)).toBe(Date.parse(client.end));
      expect(Boolean(server.singleSubmission)).toBe(Boolean(client.singleSubmission));
      const weights = Object.fromEntries(Object.entries(server.questions).map(([q, { weight }]) => [q, weight]));
      expect(weights).toEqual(client.weights);
    });
  }
});

describe("Code.gs admin list matches src/admins.js", () => {
  it("lists the same emails", () => {
    const source = readFileSync(new URL("../src/admins.js", import.meta.url), "utf8");
    const clientAdmins = [...source.matchAll(/"([^"]+@[^"]+)"/g)].map((match) => match[1].toLowerCase());
    expect([...api.ADMINS].sort()).toEqual(clientAdmins.sort());
    expect(clientAdmins.length).toBeGreaterThan(0);
  });
});
