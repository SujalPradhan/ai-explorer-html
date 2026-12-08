import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
export const CODE_PATH = join(here, "../../apps-script/Code.gs");
export const CLIENT_ID = "1028298736805-q3sc9fp5n0vfr4beehrrs0tads5m230c.apps.googleusercontent.com";

/**
 * Loads apps-script/Code.gs into a sandbox with in-memory SpreadsheetApp, UrlFetchApp, LockService,
 * ContentService and PropertiesService, and a clock the caller controls.
 */
export function loadAppsScript({ now = Date.parse("2026-11-18T12:00:00+05:30"), code = readFileSync(CODE_PATH, "utf8") } = {}) {
  const state = { now, tokens: {}, rows: [], header: null, locks: { waited: 0, released: 0 }, appendedWhileLocked: [], fetches: [], sheetId: null };

  class FakeDate extends Date {
    constructor(...args) {
      super(...(args.length ? args : [state.now]));
    }
    static now() {
      return state.now;
    }
  }

  const sheet = {
    appendRow(values) {
      if (!state.header && values[0] === "Time") state.header = values;
      else {
        state.appendedWhileLocked.push(state.locks.waited - state.locks.released === 1);
        state.rows.push(values);
      }
    },
    setFrozenRows() {},
    getIndex: () => 1,
    getLastRow: () => state.rows.length + (state.header ? 1 : 0),
    getRange(row, col, numRows, numCols) {
      const offset = state.header ? 2 : 1;
      return {
        getValues: () =>
          state.rows.slice(row - offset, row - offset + numRows).map((values) => values.slice(col - 1, col - 1 + numCols)),
      };
    },
  };
  const spreadsheet = {
    getSheetByName: () => (state.header ? sheet : null),
    insertSheet: () => sheet,
    getSpreadsheetTimeZone: () => state.timeZone,
    setSpreadsheetTimeZone: (tz) => {
      state.timeZone = tz;
    },
  };

  const sandbox = {
    console,
    Date: FakeDate,
    JSON,
    Object,
    Number,
    String,
    Array,
    Math,
    encodeURIComponent,
    LockService: {
      getScriptLock: () => ({
        waitLock: () => {
          state.locks.waited++;
        },
        releaseLock: () => {
          state.locks.released++;
        },
      }),
    },
    Session: { getScriptTimeZone: () => "Asia/Kolkata" },
    PropertiesService: { getScriptProperties: () => ({ getProperty: () => state.sheetId }) },
    SpreadsheetApp: {
      getActiveSpreadsheet: () => spreadsheet,
      openById: (id) => {
        state.openedId = id;
        return spreadsheet;
      },
    },
    UrlFetchApp: {
      fetch(url) {
        state.fetches.push(url);
        const token = decodeURIComponent(url.split("id_token=")[1] ?? "");
        const claims = state.tokens[token];
        const body = claims ? JSON.stringify(claims) : JSON.stringify({ error: "invalid_token" });
        return { getResponseCode: () => (claims ? 200 : 400), getContentText: () => body };
      },
    },
    ContentService: {
      MimeType: { JSON: "JSON" },
      createTextOutput: (text) => ({ text, setMimeType() { return this; }, getContent() { return text; } }),
    },
  };
  vm.createContext(sandbox);
  const api = vm.runInContext(
    `${code}\n;({ doPost, doGet, parseUrl, checkPrompt, checkHttpsLink, checkAiStudioLink, checkNotebookLmLink, checkImage, ADMINS, EXAMS })`,
    sandbox,
  );

  const call = (action, payload = {}, method = "POST") => {
    const output = method === "POST"
      ? api.doPost({ postData: { contents: JSON.stringify({ action, ...payload }) } })
      : api.doGet({ parameter: { action, ...payload } });
    return JSON.parse(output.getContent());
  };

  /** Registers a Google ID token and returns its string. */
  const issueToken = (email, overrides = {}, token = `tok-${Object.keys(state.tokens).length}-${email}`) => {
    state.tokens[token] = {
      aud: CLIENT_ID,
      iss: "https://accounts.google.com",
      email,
      email_verified: "true",
      exp: String(Math.floor(state.now / 1000) + 90 * 86400),
      ...overrides,
    };
    return token;
  };

  return { state, api, call, issueToken };
}
