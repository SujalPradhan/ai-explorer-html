import { describe, expect, it } from "vitest";
import { appIdFromLink, editDistance, screenshotShowsLink, screenshotShowsMakeScenario } from "../src/aix-screenshot-match.js";

const ID = "1QFkOYBcH3-2fp3mFI874jLjQ80J1dDBi";
const DRIVE = `https://aistudio.google.com/apps/drive/${ID}`;
const SHORT = `https://ai.studio/apps/${ID}`;
const bar = (id) => `aistudio.google.com/apps/drive/${id}\n  Untitled app`;

describe("appIdFromLink", () => {
  it("reads the id from both link shapes", () => {
    expect(appIdFromLink(DRIVE)).toBe(ID);
    expect(appIdFromLink(SHORT)).toBe(ID);
  });

  it("returns empty for no link, other hosts and short ids", () => {
    for (const value of ["", null, "https://example.com/apps/" + ID, "https://ai.studio/apps/abc123"]) {
      expect(appIdFromLink(value), String(value)).toBe("");
    }
  });
});

describe("screenshotShowsLink", () => {
  it("accepts an exact read for both link shapes", () => {
    expect(screenshotShowsLink(bar(ID), DRIVE)).toBe(true);
    expect(screenshotShowsLink(`ai.studio/apps/${ID}`, SHORT)).toBe(true);
    expect(screenshotShowsLink(bar(ID), SHORT)).toBe(true);
  });

  it("accepts one or two characters of OCR noise", () => {
    expect(screenshotShowsLink(bar(ID.replace("QFk", "QFx")), DRIVE)).toBe(true);
    expect(screenshotShowsLink(bar(ID.replace("QFkOY", "QFkxY").replace("874", "8z4")), DRIVE)).toBe(true);
    expect(screenshotShowsLink(bar(ID.slice(0, -1)), DRIVE)).toBe(true);
  });

  it("accepts l, I, 1, O, 0 confusions and an id wrapped over lines", () => {
    expect(screenshotShowsLink(bar(ID.replace("OYB", "0YB").replace("jLj", "jIj")), DRIVE)).toBe(true);
    expect(screenshotShowsLink(`aistudio.google.com/apps/drive/${ID.slice(0, 15)}\n${ID.slice(15)}`, DRIVE)).toBe(true);
  });

  it("rejects a different id, three or more errors, no URL and an empty read", () => {
    expect(screenshotShowsLink(bar("1xyzABCDEFGHIJKLMNOPQRSTUVWXYZ"), DRIVE)).toBe(false);
    expect(screenshotShowsLink(bar(ID.replace("QFkOYB", "QFkZZZ")), DRIVE)).toBe(false);
    expect(screenshotShowsLink("Untitled app  Share  Deploy", DRIVE)).toBe(false);
    expect(screenshotShowsLink("", DRIVE)).toBe(false);
  });

  it("rejects when the link has no usable id", () => {
    expect(screenshotShowsLink(bar(ID), "")).toBe(false);
    expect(screenshotShowsLink(bar(ID), "https://ai.studio/apps/abc")).toBe(false);
  });
});

describe("real AI Studio uuid links", () => {
  const UUID = "2aeba2cd-d87f-42b0-a054-a92f1fcd37a3";
  const LINK = `https://ai.studio/apps/${UUID}`;
  const BAR = (id) => `aistudio.google.com/apps/${id}?showPreview=true&showAssistant=true&fullscreenA`;

  it("reads the id from every link shape and ignores the query string", () => {
    for (const link of [
      LINK,
      `https://ai.studio/apps/drive/${UUID}`,
      `https://aistudio.google.com/apps/${UUID}`,
      `https://aistudio.google.com/apps/drive/${UUID}?showPreview=true`,
    ]) expect(appIdFromLink(link), link).toBe(UUID);
  });

  it("matches an address bar with the query string and OCR noise", () => {
    expect(screenshotShowsLink(BAR(UUID), LINK)).toBe(true);
    expect(screenshotShowsLink(BAR(UUID.replace("a92f1f", "a92fIf").replace("d87f", "d8Zf")), LINK)).toBe(true);
    expect(screenshotShowsLink(BAR(UUID.replace("2aeba2cd", "2aebQ2cd")), LINK)).toBe(true);
  });

  it("rejects a different uuid", () => {
    expect(screenshotShowsLink(BAR("9f3c1d7e-41b2-4c8a-b6e0-5d2a7c9e1f48"), LINK)).toBe(false);
    expect(screenshotShowsLink(BAR(UUID.replace("2aeba2cd-d87f", "7c1d9e0b-4a63")), LINK)).toBe(false);
  });
});

describe("editDistance", () => {
  it("is the best substring distance", () => {
    expect(editDistance("abc", "xxabcxx")).toBe(0);
    expect(editDistance("abc", "xxaxcxx")).toBe(1);
    expect(editDistance("abc", "")).toBe(3);
  });
});

describe("screenshotShowsMakeScenario", () => {
  const ok = [
    "eu1.make.com/1234567/scenarios/7654321/edit",
    "https://eu1.make.com/1234567/scenarios/7654321/edit",
    "us1.make.com/9876543/scenarios/1122334/edit",
    "https://eu2.make.com/555123/scenarios/4455667",
    "https://www.make.com/1234567/scenarios/7654321/edit",
    "make.com/1234567/scenarios/7654321/edit",
    "Make  eu1.make.com / 1234567 / scenarios / 7654321 / edit\nMy agent",
    "https://eu1.make.com/organization/1234567/team/765432/scenarios/7654321/edit",
  ];
  const bad = [
    "",
    null,
    "https://www.make.com/en",
    "make.com",
    "https://notmake.com.example/1234567/scenarios/7654321",
    "notmake.com/1234567/scenarios/7654321",
    "https://eu1.make.com/1234567/scenarios",
    "https://eu1.make.com/1234567/scenarios/abc/edit",
    "https://example.com/1234567/scenarios/7654321/edit",
    "aistudio.google.com/apps/drive/1QFkOYBcH3-2fp3mFI874jLjQ80J1dDBi",
    "Create scenarios in Make. Build your first scenario 1234567 today",
  ];

  it("accepts real-looking scenario URLs with and without https", () => {
    for (const text of ok) expect(screenshotShowsMakeScenario(text), text).toBe(true);
  });

  it("rejects the home page, no URL, look-alike hosts and URLs without a scenario id", () => {
    for (const text of bad) expect(screenshotShowsMakeScenario(text), String(text)).toBe(false);
  });

  it("accepts small OCR noise in make.com and scenarios", () => {
    for (const text of [
      "https://eu1.rnake.com/1234567/scenarios/7654321/edit",
      "https://eu1.make.com/1234567/scenari0s/7654321/edit",
      "https://eu1.make.corn/1234567/scenarlos/7654321/edit",
      "eu1.mak.com/1234567/scenarios/7654321/edit",
      "eu1.make.com/l234567/scenarios/7654321/edit",
    ]) {
      expect(screenshotShowsMakeScenario(text), text).toBe(true);
    }
  });
});
