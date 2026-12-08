export const MAX_DISTANCE = 2;

const APP_ID = /(?:aistudio\.google\.com|ai\.studio)\/apps\/(?:drive\/)?([A-Za-z0-9_-]{15,60})/;

/** Returns the app id in an AI Studio link, or "" when the link has none. */
export const appIdFromLink = (link) => APP_ID.exec(String(link ?? ""))?.[1] ?? "";

/** Folds the characters OCR commonly confuses so ids compare loosely. */
export const normalize = (text) =>
  String(text ?? "")
    .toLowerCase()
    .replace(/rn/g, "m")
    .replace(/[\s._\-|!']/g, "")
    .replace(/o/g, "0")
    .replace(/[li]/g, "1");

/** Smallest edit distance between the pattern and any substring of the text. */
export const editDistance = (pattern, text) => {
  const m = pattern.length;
  let prev = Array.from({ length: m + 1 }, (_, i) => i);
  let best = m;
  for (let j = 1; j <= text.length; j++) {
    const cur = [0];
    for (let i = 1; i <= m; i++) {
      cur[i] = Math.min(prev[i] + 1, cur[i - 1] + 1, prev[i - 1] + (pattern[i - 1] === text[j - 1] ? 0 : 1));
    }
    best = Math.min(best, cur[m]);
    prev = cur;
  }
  return best;
};

/** True when the OCR text contains the app id of the pasted link, allowing small OCR errors. */
export const screenshotShowsLink = (ocrText, link) => {
  const id = normalize(appIdFromLink(link));
  return Boolean(id) && editDistance(id, normalize(ocrText)) <= MAX_DISTANCE;
};

const SCENARIO_FOLD = (text) =>
  String(text ?? "")
    .toLowerCase()
    .replace(/rn/g, "m")
    .replace(/[\s|!'_]/g, "")
    .replace(/o/g, "0")
    .replace(/[li]/g, "1");

const MAX_GAP = 40;
const HOST_BOUNDARY = /(?:^|[^a-z0-9]|(?:eu|us|www)\d?)$/;

/** End indexes j where the pattern is within `max` edits of text.slice(from, j). */
const prefixEnds = (pattern, text, from, max) => {
  const m = pattern.length;
  let prev = Array.from({ length: m + 1 }, (_, i) => i);
  const ends = [];
  for (let j = from + 1; j <= text.length && j <= from + m + max; j++) {
    const cur = [j - from];
    for (let i = 1; i <= m; i++) {
      cur[i] = Math.min(prev[i] + 1, cur[i - 1] + 1, prev[i - 1] + (pattern[i - 1] === text[j - 1] ? 0 : 1));
    }
    if (cur[m] <= max) ends.push(j);
    prev = cur;
  }
  return ends;
};

const HOST = SCENARIO_FOLD("make.com");
const SCENARIOS = SCENARIO_FOLD("scenarios");

/** True when the OCR text shows a Make scenario URL: make.com, then scenarios and a numeric id, allowing one OCR error in each word. */
export const screenshotShowsMakeScenario = (ocrText) => {
  const text = SCENARIO_FOLD(ocrText);
  for (let start = 0; start < text.length; start++) {
    if (!HOST_BOUNDARY.test(text.slice(0, start))) continue;
    for (const hostEnd of prefixEnds(HOST, text, start, 1)) {
      for (let from = hostEnd; from <= hostEnd + MAX_GAP && from < text.length; from++) {
        for (const end of prefixEnds(SCENARIOS, text, from, 1)) {
          if (/^\/?\d{3,}/.test(text.slice(end))) return true;
        }
      }
    }
  }
  return false;
};
