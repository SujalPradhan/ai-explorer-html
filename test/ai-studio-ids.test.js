import { describe, expect, it } from "vitest";
import { checkAiStudioLink } from "../src/aix-link-rules.js";
import { appIdFromLink, screenshotShowsLink } from "../src/aix-screenshot-match.js";
import { loadAppsScript } from "./support/apps-script-harness.js";

const { api } = loadAppsScript();

const UUID = "2aeba2cd-d87f-42b0-a054-a92f1fcd37a3";
const OTHER_UUID = "9f1c7b3e-41aa-4c5d-8e02-6b7d3a55c0de";
const DRIVE_ID = "1QFkOYBcH3-2fp3mFI874jLjQ80J1dDBi";
const QUERY = "?showPreview=true&showAssistant=true";

const formats = [
  ["UUID on aistudio.google.com", `https://aistudio.google.com/apps/${UUID}`, UUID],
  ["UUID with preview query", `https://aistudio.google.com/apps/${UUID}${QUERY}`, UUID],
  ["UUID with trailing slash", `https://aistudio.google.com/apps/${UUID}/`, UUID],
  ["UUID with trailing slash and query", `https://aistudio.google.com/apps/${UUID}/${QUERY}`, UUID],
  ["UUID with fragment", `https://aistudio.google.com/apps/${UUID}#chat`, UUID],
  ["UUID with surrounding spaces", `  https://aistudio.google.com/apps/${UUID}  `, UUID],
  ["drive id", `https://aistudio.google.com/apps/drive/${DRIVE_ID}`, DRIVE_ID],
  ["drive id with query", `https://aistudio.google.com/apps/drive/${DRIVE_ID}${QUERY}`, DRIVE_ID],
  ["drive id with trailing slash", `https://aistudio.google.com/apps/drive/${DRIVE_ID}/`, DRIVE_ID],
  ["ai.studio UUID", `https://ai.studio/apps/${UUID}`, UUID],
  ["ai.studio UUID with query", `https://ai.studio/apps/${UUID}${QUERY}`, UUID],
  ["ai.studio drive id", `https://ai.studio/apps/${DRIVE_ID}`, DRIVE_ID],
  ["ai.studio drive path", `https://ai.studio/apps/drive/${DRIVE_ID}/`, DRIVE_ID],
];

const rejected = [
  ["http scheme", `http://aistudio.google.com/apps/${UUID}`],
  ["http scheme on ai.studio", `http://ai.studio/apps/${UUID}`],
  ["other host", `https://example.com/apps/${UUID}`],
  ["lookalike host", `https://aistudio.google.com.evil.com/apps/${UUID}`],
  ["no id", "https://aistudio.google.com/apps/"],
  ["no id with query", `https://aistudio.google.com/apps${QUERY}`],
  ["drive without id", "https://aistudio.google.com/apps/drive/"],
  ["id only in the query", `https://aistudio.google.com/?next=/apps/${UUID}`],
  ["not a link", UUID],
];

describe("AI Studio link formats, client rule", () => {
  it.each(formats)("accepts %s", (_, link) => {
    expect(checkAiStudioLink(link)).toBe("");
  });
  it.each(rejected)("rejects %s", (_, link) => {
    expect(checkAiStudioLink(link)).not.toBe("");
  });
});

describe("AI Studio link formats, Code.gs rule", () => {
  const gsRule = (link) => api.checkAiStudioLink(link);
  it.each(formats)("accepts %s", (_, link) => {
    expect(gsRule(link)).toBe("");
  });
  it.each(rejected)("rejects %s", (_, link) => {
    expect(gsRule(link)).not.toBe("");
  });
  it("accepts every format through a real submit", () => {
    const env = loadAppsScript();
    for (const [index, [, link]] of formats.entries()) {
      const email = `learner${index}@example.com`;
      const reply = env.call("submit", {
        idToken: env.issueToken(email),
        quiz: "aix-2026-11-as1",
        answers: { "q-aix-as1-prompt": "A prompt", "q-aix-as1-link": link, "q-aix-as1-image": "image:checked" },
        scores: { "q-aix-as1-prompt": 1, "q-aix-as1-link": 1, "q-aix-as1-image": 1 },
      });
      expect(reply.total, link).toBe(3);
    }
    expect(env.state.rows).toHaveLength(formats.length);
  });
});

describe("appIdFromLink for every format", () => {
  it.each(formats)("reads the id from %s", (_, link, id) => {
    expect(appIdFromLink(link)).toBe(id);
  });
  it("returns empty for links without an app id", () => {
    for (const [, link] of rejected.filter(([name]) => /host|no id|query$|not a link/.test(name))) {
      expect(appIdFromLink(link), link).toBe("");
    }
  });
});

describe("screenshot matcher with real address bar readings", () => {
  const bars = [
    `aistudio.google.com/apps/${UUID}`,
    `aistudio.google.com/apps/${UUID}${QUERY}`,
    `https://aistudio.google.com/apps/${UUID}?showPreview=true&showAssistant=true\n  Build a habit tracker`,
    `ai.studio/apps/${UUID}`,
    `aistudio.google.com/apps/drive/${DRIVE_ID}${QUERY}`,
  ];
  it.each(formats)("matches a bar showing the id of %s", (_, link, id) => {
    const bar = link.includes("drive") ? `aistudio.google.com/apps/drive/${id}${QUERY}` : `aistudio.google.com/apps/${id}${QUERY}`;
    expect(screenshotShowsLink(bar, link)).toBe(true);
  });
  it.each(bars)("matches the UUID link against %s", (bar) => {
    const link = bar.includes(DRIVE_ID) ? `https://aistudio.google.com/apps/drive/${DRIVE_ID}` : `https://aistudio.google.com/apps/${UUID}`;
    expect(screenshotShowsLink(bar, link)).toBe(true);
  });
  it("tolerates one or two OCR errors in a UUID followed by a query", () => {
    expect(screenshotShowsLink(`aistudio.google.com/apps/${UUID.replace("d87f", "d8lf")}${QUERY}`, `https://aistudio.google.com/apps/${UUID}`)).toBe(true);
    expect(screenshotShowsLink(`aistudio.google.com/apps/${UUID.replace("2aeba", "2aebo").replace("a92f", "a9zf")}${QUERY}`, `https://aistudio.google.com/apps/${UUID}`)).toBe(true);
  });
  it("rejects a different UUID, with and without the query", () => {
    const link = `https://aistudio.google.com/apps/${UUID}`;
    expect(screenshotShowsLink(`aistudio.google.com/apps/${OTHER_UUID}`, link)).toBe(false);
    expect(screenshotShowsLink(`aistudio.google.com/apps/${OTHER_UUID}${QUERY}`, link)).toBe(false);
    expect(screenshotShowsLink(`aistudio.google.com/apps/drive/${DRIVE_ID}${QUERY}`, link)).toBe(false);
  });
  it("rejects a UUID that differs by one block and an unrelated page", () => {
    const link = `https://aistudio.google.com/apps/${UUID}`;
    expect(screenshotShowsLink(`aistudio.google.com/apps/${UUID.replace("d87f-42b0-a054", "1111-2222-3333")}${QUERY}`, link)).toBe(false);
    expect(screenshotShowsLink(`Google AI Studio  Build  Dashboard  Documentation`, link)).toBe(false);
    expect(screenshotShowsLink("", link)).toBe(false);
  });
});
