/**
 * AI Explorer submissions backend: a Google Apps Script web app that stores submissions in a Google Sheet.
 *
 * Actions (POST a JSON body as text/plain, or GET with query parameters for read-only actions):
 *   submit  { idToken, quiz, answers, scores }  verify, grade again on the server, append one row
 *   status  { idToken, quiz }                   the learner's own saved rows for one quiz
 *   scores  { idToken }                          the learner's own rows across quizzes
 * Every response is JSON: { data... } or { error, code }.
 */

const GOOGLE_CLIENT_ID = "1028298736805-q3sc9fp5n0vfr4beehrrs0tads5m230c.apps.googleusercontent.com";
const TOKENINFO_URL = "https://oauth2.googleapis.com/tokeninfo?id_token=";
const GOOGLE_ISSUERS = ["accounts.google.com", "https://accounts.google.com"];
const SHEET_TAB = "Submissions";
const SHEET_HEADER = ["Time", "Email", "Quiz", "Score", "Max", "Answers"];
const SUBMISSION_GRACE_MS = 2 * 60 * 1000;
const LOCK_WAIT_MS = 30000;
const MAX_PROMPT_CHARS = 10000;
const MAX_STORED_ANSWER_CHARS = 12000;
const MAX_ROWS_RETURNED = 2000;
const STATUS_ROWS = 3;
const IMAGE_CHECKED = "image:checked";

const HTTPS_ERROR = "Enter a full link that starts with https://";
const AI_STUDIO_ERROR = "Paste your AI Studio app link, e.g. https://ai.studio/apps/<app id>";
const NOTEBOOKLM_ERROR = "Paste your NotebookLM link, e.g. https://notebooklm.google.com/notebook/<notebook id>";
const PROMPT_EMPTY_ERROR = "Paste the prompt you used.";
const PROMPT_LONG_ERROR = "The prompt is too long. Keep it under 10,000 characters.";
const IMAGE_ERROR = "Upload an image first.";

const ADMINS = [
  "chanda.akshayratna@straive.com",
  "rajat.sanan@straive.com",
  "pradhansujal23@gmail.com",
  "sujal.rajpradhan@straive.com",
  "23f2004759@ds.study.iitm.ac.in",
];

const EXAMS = {
  "aix-2026-11-as1": {
    title: "AS1: Vibe coding",
    start: "2026-12-09T00:00:00+05:30",
    end: "2026-12-31T23:59:59+05:30",
    singleSubmission: true,
    questions: {
      "q-aix-as1-prompt": { weight: 1, rule: "prompt" },
      "q-aix-as1-link": { weight: 1, rule: "aiStudioLink" },
      "q-aix-as1-image": { weight: 1, rule: "image" },
    },
  },
  "aix-2026-11-as2": {
    title: "AS2: NotebookLM",
    start: "2026-12-09T00:00:00+05:30",
    end: "2026-12-31T23:59:59+05:30",
    singleSubmission: true,
    questions: {
      "q-aix-as2-prompt": { weight: 1, rule: "prompt" },
      "q-aix-as2-link": { weight: 1, rule: "notebookLmLink" },
      "q-aix-as2-deck": { weight: 1, rule: "httpsLink" },
    },
  },
  "aix-2026-11-as3": {
    title: "AS3: AI Agents (Make.com)",
    start: "2026-12-09T00:00:00+05:30",
    end: "2026-12-31T23:59:59+05:30",
    singleSubmission: true,
    questions: {
      "q-aix-as3-image": { weight: 1, rule: "image" },
    },
  },
  "aix-2026-11-as4": {
    title: "AS4: GitHub workflow",
    start: "2026-12-09T00:00:00+05:30",
    end: "2026-12-31T23:59:59+05:30",
    singleSubmission: false,
    questions: {
      "q-aix-as4-link": { weight: 1, rule: "httpsLink" },
    },
  },
  "aix-2026-11-p1": {
    title: "P1: Project",
    start: "2026-12-09T00:00:00+05:30",
    end: "2026-12-31T23:59:59+05:30",
    singleSubmission: false,
    questions: {
      "q-aix-p1-link": { weight: 1, rule: "httpsLink" },
    },
  },
};

/* ---------- Entry points ---------- */

function doPost(e) {
  let request;
  try {
    request = JSON.parse((e && e.postData && e.postData.contents) || "");
  } catch (error) {
    return respond({ error: "The request body is not valid JSON.", code: "BAD_REQUEST" });
  }
  return respond(route(request, "POST"));
}

function doGet(e) {
  return respond(route((e && e.parameter) || {}, "GET"));
}

function respond(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}

function fail(code, error) {
  return { error: error, code: code };
}

function route(request, method) {
  try {
    if (!request || typeof request !== "object") return fail("BAD_REQUEST", "Missing request.");
    const action = String(request.action || "");
    if (action === "ping") return { data: "ok" };
    if (action !== "submit" && action !== "status" && action !== "scores") {
      return fail("BAD_REQUEST", "Unknown action.");
    }
    if (action === "submit" && method !== "POST") return fail("BAD_REQUEST", "Submit must be a POST.");
    const auth = verifyIdToken(request.idToken);
    if (auth.error) return auth;
    if (action === "submit") return submit(auth.email, request);
    if (action === "status") return status(auth.email, request);
    return scores(auth.email);
  } catch (error) {
    console.error(error && error.stack ? error.stack : String(error));
    return fail("SERVER", "Something went wrong on the server. Please retry.");
  }
}

/* ---------- Sign-in ---------- */

function verifyIdToken(idToken) {
  const expired = "Your sign-in has expired or is invalid. Sign in again.";
  if (!idToken || typeof idToken !== "string") return fail("AUTH", expired);
  let response;
  try {
    response = UrlFetchApp.fetch(TOKENINFO_URL + encodeURIComponent(idToken), { muteHttpExceptions: true });
  } catch (error) {
    return fail("SERVER", "Could not verify your sign-in with Google. Please retry.");
  }
  if (response.getResponseCode() !== 200) return fail("AUTH", expired);
  let info;
  try {
    info = JSON.parse(response.getContentText());
  } catch (error) {
    return fail("AUTH", expired);
  }
  if (!info || info.aud !== GOOGLE_CLIENT_ID) return fail("AUTH", expired);
  if (String(info.email_verified) !== "true" || !info.email) return fail("AUTH", expired);
  if (GOOGLE_ISSUERS.indexOf(info.iss) < 0) return fail("AUTH", expired);
  if (!(Number(info.exp) * 1000 > Date.now())) return fail("AUTH", expired);
  return { email: String(info.email).trim().toLowerCase() };
}

function isAdmin(email) {
  return ADMINS.indexOf(String(email || "").trim().toLowerCase()) >= 0;
}

/* ---------- Actions ---------- */

function submit(email, request) {
  const quiz = String(request.quiz || "");
  const exam = Object.prototype.hasOwnProperty.call(EXAMS, quiz) ? EXAMS[quiz] : null;
  if (!exam) return fail("BAD_REQUEST", quiz + ": unknown exam");
  const admin = isAdmin(email);
  const now = Date.now();

  if (!admin) {
    const start = Date.parse(exam.start);
    const end = Date.parse(exam.end);
    if (now < start) return fail("WINDOW", exam.title + " opens at " + new Date(start).toISOString());
    if (now > end + SUBMISSION_GRACE_MS) return fail("WINDOW", "Deadline was " + new Date(end).toISOString());
  }

  const answers = collectAnswers(exam, request.answers);
  const graded = grade(exam, answers, request.scores);
  const single = exam.singleSubmission && !admin;

  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(LOCK_WAIT_MS);
  } catch (error) {
    return fail("BUSY", "The server is busy. Please submit again in a moment.");
  }
  try {
    const sheet = getSheet();
    if (single && hasSubmission(sheet, email, quiz)) {
      return fail("DUPLICATE", titlePrefix(exam) + " is already submitted. You can't resubmit.");
    }
    if (single && graded.total < graded.max) return fail("INCOMPLETE", "Complete all questions before submitting.");
    sheet.appendRow([new Date(now), email, quiz, graded.total, graded.max, JSON.stringify(storedAnswers(answers))]);
  } finally {
    lock.releaseLock();
  }
  return {
    data: "Submitted",
    time: now,
    total: graded.total,
    max: graded.max,
    scores: graded.scores,
    adjustments: graded.adjustments,
    zeroed: graded.zeroed,
  };
}

function status(email, request) {
  const quiz = String(request.quiz || "");
  if (!Object.prototype.hasOwnProperty.call(EXAMS, quiz)) return fail("BAD_REQUEST", quiz + ": unknown exam");
  const rows = ownRows(email).filter(function (row) {
    return row.quiz === quiz;
  });
  const data = rows.slice(0, STATUS_ROWS).map(function (row) {
    const marks = grade(EXAMS[quiz], row.answers).scores;
    return { time: row.time, quiz: row.quiz, email: row.email, total: row.total, max: row.max, result: { answers: row.answers, scores: marks } };
  });
  return { data: data };
}

function scores(email) {
  const data = ownRows(email)
    .slice(0, MAX_ROWS_RETURNED)
    .map(function (row) {
      return { quiz: row.quiz, time: row.time, total: row.total, max: row.max };
    });
  return { data: data };
}

/* ---------- Grading ---------- */

function collectAnswers(exam, submitted) {
  const answers = {};
  Object.keys(exam.questions).forEach(function (id) {
    const value = submitted && typeof submitted === "object" ? submitted[id] : "";
    answers[id] = typeof value === "string" ? value : "";
  });
  return answers;
}

function storedAnswers(answers) {
  const stored = {};
  Object.keys(answers).forEach(function (id) {
    stored[id] = answers[id].slice(0, MAX_STORED_ANSWER_CHARS);
  });
  return stored;
}

/** Scores come only from the rules below; the client's scores are used to report differences. */
function grade(exam, answers, claimed) {
  const scores = {};
  const adjustments = {};
  const zeroed = {};
  let total = 0;
  let max = 0;
  Object.keys(exam.questions).forEach(function (id) {
    const question = exam.questions[id];
    const error = RULES[question.rule](answers[id]);
    const score = error ? 0 : question.weight;
    const checked = Number(claimed && typeof claimed === "object" ? claimed[id] : 0) || 0;
    scores[id] = score;
    total += score;
    max += question.weight;
    if (checked !== score) adjustments[id] = { checked: checked, saved: score };
    if (error && checked > 0) zeroed[id] = error;
  });
  return { total: total, max: max, scores: scores, adjustments: adjustments, zeroed: zeroed };
}

const RULES = {
  prompt: checkPrompt,
  httpsLink: checkHttpsLink,
  aiStudioLink: checkAiStudioLink,
  notebookLmLink: checkNotebookLmLink,
  image: checkImage,
};

function checkPrompt(value) {
  const text = String(value == null ? "" : value);
  if (!text.trim()) return PROMPT_EMPTY_ERROR;
  if (text.length > MAX_PROMPT_CHARS) return PROMPT_LONG_ERROR;
  return "";
}

function checkImage(value) {
  return value === IMAGE_CHECKED ? "" : IMAGE_ERROR;
}

function checkHttpsLink(value) {
  const url = parseUrl(value);
  return url && url.hostname.indexOf(".") >= 0 ? "" : HTTPS_ERROR;
}

function checkAiStudioLink(value) {
  return checkPathLink(value, ["ai.studio", "aistudio.google.com"], "/apps/", AI_STUDIO_ERROR, "drive");
}

function checkNotebookLmLink(value) {
  return checkPathLink(value, ["notebooklm.google.com", "notebook.google.com"], "/notebook/", NOTEBOOKLM_ERROR);
}

function checkPathLink(value, hosts, prefix, error, skipSegment) {
  const url = parseUrl(value);
  if (!url || hosts.indexOf(url.hostname) < 0) return error;
  const rest = url.pathname.indexOf(prefix) === 0 ? url.pathname.slice(prefix.length) : "";
  const segments = rest.split("/").filter(Boolean);
  if (segments[0] === skipSegment) segments.shift();
  return segments.length ? "" : error;
}

/**
 * Parses an https URL the way the browser's URL class does for the cases that matter here.
 * Returns { hostname, pathname } or null when the value is not a valid https URL.
 */
function parseUrl(value) {
  const text = String(value == null ? "" : value).trim().replace(/[\t\n\r]/g, "");
  const scheme = /^([A-Za-z][A-Za-z0-9+.\-]*):([\s\S]*)$/.exec(text);
  if (!scheme || scheme[1].toLowerCase() !== "https") return null;
  const rest = scheme[2].replace(/\\/g, "/").replace(/^\/*/, "");
  const parts = /^([^\/?#]*)([^?#]*)/.exec(rest);
  let host = parts[1];
  const at = host.lastIndexOf("@");
  if (at >= 0) host = host.slice(at + 1);
  const port = /:(\d*)$/.exec(host);
  if (port) {
    if (port[1] && Number(port[1]) > 65535) return null;
    host = host.slice(0, port.index);
  }
  host = host.toLowerCase();
  if (!host || /[\u0000- \u007f#%\/:<>?@\[\\\]^|]/.test(host)) return null;
  return { hostname: host, pathname: normalizePath(parts[2]) };
}

function normalizePath(path) {
  if (!path) return "/";
  const segments = path.split("/").slice(1);
  const out = [];
  segments.forEach(function (segment, index) {
    const last = index === segments.length - 1;
    const name = segment.toLowerCase();
    const parent = name === ".." || name === ".%2e" || name === "%2e." || name === "%2e%2e";
    const current = name === "." || name === "%2e";
    if (parent) {
      out.pop();
      if (last) out.push("");
    } else if (current) {
      if (last) out.push("");
    } else out.push(segment);
  });
  return "/" + out.join("/");
}

/* ---------- Sheet ---------- */

function titlePrefix(exam) {
  return String(exam.title || "").split(":")[0] || "This assessment";
}

function getSpreadsheet() {
  const id = PropertiesService.getScriptProperties().getProperty("SHEET_ID");
  const spreadsheet = id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
  if (!spreadsheet) throw new Error("No spreadsheet: set the SHEET_ID script property or bind the script to a sheet.");
  return spreadsheet;
}

function getSheet() {
  const spreadsheet = getSpreadsheet();
  const timeZone = Session.getScriptTimeZone();
  if (spreadsheet.getSpreadsheetTimeZone() !== timeZone) spreadsheet.setSpreadsheetTimeZone(timeZone);
  let sheet = spreadsheet.getSheetByName(SHEET_TAB);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(SHEET_TAB, 0);
    sheet.appendRow(SHEET_HEADER);
    sheet.setFrozenRows(1);
  } else if (sheet.getIndex() !== 1) {
    spreadsheet.setActiveSheet(sheet);
    spreadsheet.moveActiveSheet(1);
  }
  return sheet;
}

function hasSubmission(sheet, email, quiz) {
  const last = sheet.getLastRow();
  if (last < 2) return false;
  return sheet
    .getRange(2, 2, last - 1, 2)
    .getValues()
    .some(function (row) {
      return String(row[0]).toLowerCase() === email && row[1] === quiz;
    });
}

/** The learner's own rows, newest first. */
function ownRows(email) {
  const sheet = getSheet();
  const last = sheet.getLastRow();
  if (last < 2) return [];
  return sheet
    .getRange(2, 1, last - 1, SHEET_HEADER.length)
    .getValues()
    .filter(function (row) {
      return String(row[1]).toLowerCase() === email;
    })
    .map(function (row) {
      let answers = {};
      try {
        answers = JSON.parse(row[5] || "{}");
      } catch (error) {
        answers = {};
      }
      const time = row[0] instanceof Date ? row[0].getTime() : Date.parse(row[0]);
      return { time: time, email: String(row[1]), quiz: String(row[2]), total: Number(row[3]), max: Number(row[4]), answers: answers };
    })
    .sort(function (a, b) {
      return b.time - a.time;
    });
}
