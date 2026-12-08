// @ts-check
import { GOOGLE_CLIENT_ID } from "./config.js";
import { ApiError, callApi, isExpired } from "./utils/api.js";

const $ = (/** @type { string } */ selector, el = document) => el.querySelector(selector);

const $alert = $("#score-alert");
const $table = $("#score-table");
const $controls = $("#score-controls");
const $history = $("#history");
const $sort = $("#sort");
const $user = $("#score-user");
const $login = $("#score-login");

let user = JSON.parse(localStorage.getItem("user") || "null");
if (user && (!user.idToken || isExpired(user))) {
  localStorage.removeItem("user");
  user = null;
}

const timeFormat = (/** @type {number} */ time) => {
  const parts = new Intl.DateTimeFormat("en-GB", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZoneName: "short",
  }).formatToParts(new Date(time));
  const byType = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  const dayPeriod = (byType.dayPeriod || "").toLowerCase();
  return `${byType.weekday} ${byType.day} ${byType.month} ${byType.year} ${byType.hour}:${byType.minute} ${dayPeriod} ${byType.timeZoneName}`;
};

const fmt2 = new Intl.NumberFormat("en-US", {
  style: "decimal",
  grouping: "always",
  maximumFractionDigits: 2,
  minimumFractionDigits: 0,
});

const state = {
  allData: [],
  data: [],
  showHistory: false,
};

function renderAlert(/** @type {string} */ kind, /** @type {string} */ message) {
  $alert.innerHTML = /* html */ `
    <div class="alert alert-${kind}" role="alert">
      ${message}
    </div>
  `;
}

function renderUser() {
  if (!user?.email) return;
  $user.innerHTML = /* html */ `
    <div id="logged-in-email">You are logged in as <strong>${user.email}</strong>.</div>
  `;
}

function scorePercent(/** @type {{ total?: number, max?: number }} */ row) {
  if (!row?.max) return 0;
  return (row.total ?? 0) / row.max;
}

function sortedData() {
  const data = [...state.data];
  const sort = $sort.value;
  const by = {
    "date-desc": (a, b) => b.time - a.time,
    "date-asc": (a, b) => a.time - b.time,
    "score-desc": (a, b) => scorePercent(b) - scorePercent(a),
    "score-asc": (a, b) => scorePercent(a) - scorePercent(b),
    "exam-asc": (a, b) => a.quiz.localeCompare(b.quiz),
    "exam-desc": (a, b) => b.quiz.localeCompare(a.quiz),
  }[sort];
  return by ? data.sort(by) : data;
}

function renderTable() {
  if (!state.data.length) {
    $table.innerHTML = "<p class='text-danger'>No scores found</p>";
    return;
  }

  const rows = sortedData();
  const latestTimes = new Map();
  for (const row of state.allData) {
    const current = latestTimes.get(row.quiz) ?? 0;
    if (row.time > current) latestTimes.set(row.quiz, row.time);
  }
  $table.innerHTML = /* html */ `
    <table class="table">
      <thead>
        <tr>
          <th>Exam</th>
          <th class="text-end">Date</th>
          <th class="text-end">Score</th>
          <th class="text-end">Percent</th>
        </tr>
      </thead>
      <tbody>
        ${
    rows
      .map((row) => {
        const percent = scorePercent(row);
        const isHistorical = state.showHistory && row.time < (latestTimes.get(row.quiz) ?? 0);
        return /* html */ `
                <tr class="${isHistorical ? "table-secondary" : ""}">
                  <td><a href="./${row.quiz}/">${row.quiz}</a></td>
                  <td class="text-end" data-value="${row.time}">${timeFormat(row.time)}</td>
                  <td class="text-end">${fmt2.format(row.total ?? 0)} / ${fmt2.format(row.max ?? 0)}</td>
                  <td class="text-end" data-value="${percent}">${fmt2.format(percent * 100)}%</td>
                </tr>
              `;
      })
      .join("")
  }
      </tbody>
    </table>
  `;
}

function selectLatestByQuiz(rows) {
  const seen = new Set();
  return rows.filter((row) => {
    if (seen.has(row.quiz)) return false;
    seen.add(row.quiz);
    return true;
  });
}

function updateView() {
  state.data = state.showHistory ? state.allData : selectLatestByQuiz(state.allData);
  renderTable();
}

async function setupLogin() {
  if (user?.email) return;
  $login.innerHTML = `<button type="button" class="btn btn-outline-light" id="login-button">Log in</button>`;
  const { default: jwtDecode } = await import("https://cdn.jsdelivr.net/npm/jwt-decode@3/+esm");
  const button = $("#login-button");
  button.addEventListener("click", () => {
    if (!window.google?.accounts?.id) {
      renderAlert("danger", "Google sign-in is unavailable. Please refresh and try again.");
      return;
    }
    window.google.accounts.id.prompt();
  });
  window.google?.accounts?.id.initialize({
    client_id: GOOGLE_CLIENT_ID,
    callback: async (response) => {
      try {
        const decoded = jwtDecode(response.credential);
        decoded.idToken = response.credential;
        localStorage.setItem("user", JSON.stringify(decoded));
        user = decoded;
        $login.innerHTML = "";
        renderUser();
        loadScores();
      } catch (error) {
        renderAlert("danger", `Failed to sign in: ${error}`);
      }
    },
  });
}

async function loadScores() {
  if (!user?.email) return;
  $table.innerHTML = `<div class="spinner-border text-primary" role="status"></div>`;
  try {
    const { data } = await callApi("scores", user);
    state.allData = data || [];
  } catch (error) {
    if (error instanceof ApiError && error.code === "AUTH") {
      localStorage.removeItem("user");
      user = null;
      $table.innerHTML = "";
      renderAlert("warning", "Your sign-in has expired. Log in again to see your scores.");
      setupLogin();
      return;
    }
    renderAlert("danger", error instanceof ApiError && error.code === "NOT_CONFIGURED" ? error.message : `Error fetching scores: ${error.message}`);
    $table.innerHTML = "";
    return;
  }

  updateView();
}

if (!user?.email) {
  renderAlert("warning", "Log in to see your scores across exams.");
  setupLogin();
} else {
  renderUser();
  state.showHistory = $history.checked;
  loadScores();
  $controls.addEventListener("change", (event) => {
    if (event.target === $history) {
      state.showHistory = $history.checked;
      updateView();
      return;
    }
    renderTable();
  });
}
