import { bootstrapAlert } from "https://cdn.jsdelivr.net/npm/bootstrap-alert@1";
import hljs from "https://cdn.jsdelivr.net/npm/highlight.js@11/+esm";
import { NodeHtmlMarkdown } from "https://cdn.skypack.dev/pin/node-html-markdown@v2.0.0-hmt6oFyzGlvite6FVaE5/mode=imports/optimized/node-html-markdown.js";
import askai from "./utils/askai.js";
import { copy } from "./utils/copy.js";
import { countdown, formatDateTime, formatTime } from "./utils/countdown.js";
import { ApiError, callApi } from "./utils/api.js";
import { login, logout } from "./utils/login.js";
import { formatScore } from "./utils/number.js";

const $body = document.body;
const $countdown = document.getElementById("countdown");
const $score = document.getElementById("score");
const $savedScore = document.getElementById("saved-score");
const $scoreLink = document.getElementById("score-link");
const $login = document.getElementById("login");
const $notification = document.getElementById("notification");
const $instructions = document.getElementById("instructions");
const $examForm = document.getElementById("exam-form");
const $loadingQuestions = document.getElementById("loading-questions");
const $questions = document.getElementById("questions");
const $sidebarQuestions = document.getElementById("sidebar-questions");
const $$check = document.querySelectorAll(".check-action");
const $$save = document.querySelectorAll(".save-action");
const $submissionStatus = document.getElementById("submission-status");
const $discuss = document.getElementById("discuss-link");
const $saveNote = document.getElementById("save-note");
let questions;
let endTime;
let isAdmin;
let isAllowed;
let isReader;
let saveHistory;
let unsaved = false; // answers edited since the last Save
let singleSubmission = false; // one-time Submit exams
let submissionLocked = false; // learner already submitted a single-submission exam
let questionIds = []; // all question ids of the loaded exam
const solvedIds = new Set(); // questions checked correct and not edited since
let restoreMarks = null;
let pendingMarks = null;
const SUBMIT_HINT = "Check all questions to enable Submit.";
const IMAGE_CHECKED = "image:checked"; // Screenshots stay in the browser; only the passed check is sent.
const IMAGE_DATA_URL = /^data:image\//;

// Update controls on every state transition, not only when questions first load.
// Preview allows drafting answers locally but never checking/saving them.
function syncExamControls() {
  const status = $body.dataset.status;
  const locked = singleSubmission && submissionLocked && !isAdmin;
  const canGrade = !locked && (isAdmin || (!isReader && status === "running"));
  const canEdit = !locked && (isAdmin || (!isReader && (status === "running" || status === "preview")));
  // Do not re-enable a check or save while its request is still in progress.
  const unavailable = (el) => !canGrade || Boolean(el.querySelector(".spinner-border"));
  [...$$check, ...$$save, $score].filter(Boolean).forEach((el) => (el.disabled = unavailable(el)));
  if (singleSubmission) {
    const blocked = questionIds.some((id) => !solvedIds.has(id));
    $$save.forEach((el) => {
      if (blocked) el.disabled = true;
      el.title = blocked ? SUBMIT_HINT : "Submit your answers. You can't resubmit.";
    });
    if (!locked) $saveNote.textContent = blocked ? SUBMIT_HINT : "Submit once you are done. You can't resubmit after this.";
  }
  $questions.querySelectorAll(".check-answer, .card-footer button").forEach((el) => (el.disabled = unavailable(el)));
  $questions.querySelectorAll("input, textarea, select").forEach((el) => (el.disabled = !canEdit));
}

const mdOptions = { bulletMarker: "-", useLinkReferenceDefinitions: false };
const sidebarFeedbackIcons = {
  success:
    /* html */ `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg"><g id="Status/success"><path id="icon/success" d="M7 0C3.136 0 0 3.136 0 7C0 10.864 3.136 14 7 14C10.864 14 14 10.864 14 7C14 3.136 10.864 0 7 0ZM5.6 10.5L2.1 7L3.087 6.013L5.6 8.519L10.913 3.206L11.9 4.2L5.6 10.5Z" fill="#12B76A"/></g></svg>`,
  error:
    /* html */ `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg"><g id="Status/error"><path id="icon/error" d="M7 0C3.136 0 0 3.136 0 7C0 10.864 3.136 14 7 14C10.864 14 14 10.864 14 7C14 3.136 10.864 0 7 0ZM7 7.7C6.615 7.7 6.3 7.385 6.3 7V4.2C6.3 3.815 6.615 3.5 7 3.5C7.385 3.5 7.7 3.815 7.7 4.2V7C7.7 7.385 7.385 7.7 7 7.7ZM7.7 10.5H6.3V9.1H7.7V10.5Z" fill="#F04438"/></g></svg>`,
  pending:
    /* html */ `<svg width="14" height="14" viewBox="0 0 14 14" fill="none" xmlns="http://www.w3.org/2000/svg"><g id="Status/pending"><path id="Vector" d="M7 0C3.136 0 0 3.136 0 7C0 10.864 3.136 14 7 14C10.864 14 14 10.864 14 7C14 3.136 10.864 0 7 0ZM7 12.6C3.906 12.6 1.4 10.094 1.4 7C1.4 3.906 3.906 1.4 7 1.4C10.094 1.4 12.6 3.906 12.6 7C12.6 10.094 10.094 12.6 7 12.6Z" fill="#F79009"/><path id="Vector_2" d="M7 1.16669C3.78 1.16669 1.16667 3.78002 1.16667 7.00002C1.16667 10.22 3.78 12.8334 7 12.8334C10.22 12.8334 12.8333 10.22 12.8333 7.00002C12.8333 3.78002 10.22 1.16669 7 1.16669ZM7 11.6667C4.42167 11.6667 2.33333 9.57835 2.33333 7.00002C2.33333 4.42169 4.42167 2.33335 7 2.33335C9.57833 2.33335 11.6667 4.42169 11.6667 7.00002C11.6667 9.57835 9.57833 11.6667 7 11.6667Z" fill="#F79009"/><path id="Vector_3" d="M7 2.33331C4.424 2.33331 2.33333 4.42398 2.33333 6.99998C2.33333 9.57598 4.424 11.6666 7 11.6666C9.576 11.6666 11.6667 9.57598 11.6667 6.99998C11.6667 4.42398 9.576 2.33331 7 2.33331ZM7 10.7333C4.93733 10.7333 3.26667 9.06265 3.26667 6.99998C3.26667 4.93731 4.93733 3.26665 7 3.26665C9.06267 3.26665 10.7333 4.93731 10.7333 6.99998C10.7333 9.06265 9.06267 10.7333 7 10.7333Z" fill="#F79009"/></g></svg>`,
};

const askAiText = ({ text, el }) => {
  if (el.matches(".ask-question")) {
    const clone = el.closest("[data-question]").cloneNode(true);
    clone.querySelectorAll("input, select, textarea, .comment, .card-footer").forEach((n) => n.remove());
    return "Write an ELI15 step-by-step solution to this assignment question for a complete novice.\n\n---\n\n"
      + NodeHtmlMarkdown.translate(clone.innerHTML, mdOptions);
  }
  return text;
};

// Keep this short. A long "Saved" badge pushes Check all off the navbar
const timeAgo = (time) => {
  const minutes = Math.floor((Date.now() - time) / (60 * 1000));
  if (minutes < 60) return `${minutes} min ago`;
  return minutes < 24 * 60 ? `${Math.floor(minutes / 60)} h ago` : `${Math.floor(minutes / (24 * 60))} d ago`;
};
function renderSavedScore() {
  const [latest] = saveHistory ?? [];
  $savedScore.textContent = latest ? `Saved: ${latest.total} / ${latest.max} · ${timeAgo(latest.time)}` : "Saved: –";
}
const waitAtLeast = (start) => new Promise((resolve) => setTimeout(resolve, start + 1000 - Date.now()));

function updateSidebarFeedback(question, correct = null) {
  const link = $sidebarQuestions.querySelector(`a[href="#h${question}"]`);
  if (!link) return;
  const item = link.closest("li");
  const number = Array.from(item.parentNode.children).indexOf(item) + 1;
  item.style.listStyle = "none";
  item.style.marginLeft = "-1.5rem";
  let icon = item.querySelector(".sidebar-feedback-icon");
  if (!icon) {
    icon = document.createElement("span");
    icon.className = "sidebar-feedback-icon me-1";
    link.before(icon);
  }
  icon.innerHTML = correct == null
    ? sidebarFeedbackIcons.pending
    : correct
    ? sidebarFeedbackIcons.success
    : sidebarFeedbackIcons.error;
  link.dataset.title ||= link.textContent;
  link.textContent = `${number}. ${link.dataset.title}`;
  link.classList.remove("text-decoration-none", "text-success", "text-danger");
}

export async function setup(quiz) {
  // Check if the quiz is valid
  let response;
  try {
    response = await import(`./exam-${quiz}.info.js`);
  } catch {
    $examForm.innerHTML = /* html */ `
      <div class="alert alert-danger" role="alert">
        <h4 class="alert-heading">Error!</h4>
        <p>Sorry, we couldn't find the quiz ${quiz}. You might have the wrong link.</p>
        <hr>
        <p class="mb-0">Please contact the exam team for assistance.</p>
      </div>`;
    $examForm.classList.remove("d-none");
    return;
  }

  // Parse the quiz configuration, show instructions, and initialize the countdown
  const { title, start, end, gradingStart, admin, instructions, allowed, read, discuss } = response.default;
  singleSubmission = Boolean(response.default.singleSubmission);
  document.title = title;
  if (discuss) {
    $discuss.href = discuss;
    $discuss.classList.remove("d-none");
  }
  if (singleSubmission) {
    $$save.forEach((el) => {
      el.textContent = "Submit";
      el.title = "Submit your answers. You can't resubmit.";
    });
    $saveNote.textContent = "Submit once you are done. You can't resubmit after this.";
  }
  $instructions.innerHTML = instructions;
  $examForm.dataset.quiz = quiz;
  $questions.dataset.quiz = quiz;

  // Log the user in. Users not logged in will be redirected, and the page will be reloaded.
  const user = login($login, { quiz });
  if (!user || !user.email) return;
  user.quiz = quiz;
  $scoreLink?.classList.remove("d-none");
  isAdmin = admin ? admin(user.email) : false;

  isAllowed = isAdmin || (allowed ? allowed(user.email) : true);
  isReader = !isAllowed && (read ? read(user.email) : false);

  // Outer availability window, shared by both modes.
  const outerStart = new Date(typeof start == "function" ? start(user.email) : start);
  const outerEnd = new Date(typeof end == "function" ? end(user.email) : end);
  const gradingOpens = gradingStart == null
    ? null
    : new Date(typeof gradingStart == "function" ? gradingStart(user.email) : gradingStart);

  // Active window [startTime, endTime], read by the countdown callback. reviewAt is when read-only review opens.
  let startTime, gradingAt, reviewAt, renderedState;

  const notify = (color, heading, bodyHtml) => {
    $notification.innerHTML = /* html */ `<div class="alert alert-${color}" role="alert">
      <h4 class="alert-heading">${heading}</h4>
      ${bodyHtml}
    </div>`;
  };

  // Render the current time band (pending/running/gap/review). Idempotent: re-renders only on a band
  // change, so the countdown callback can call it every tick.
  const applyState = async () => {
    const now = new Date();
    const state = isAdmin
      ? "running" // admins always see the exam as running
      : now < startTime
      ? "pending"
      : now < gradingAt
      ? "preview"
      : now <= endTime
      ? "running"
      : now < reviewAt
      ? "gap"
      : "review";
    $body.dataset.status = isAdmin ? "admin" : state;
    if (state === renderedState) return;
    renderedState = state;

    if (state === "pending") {
      $examForm.classList.add("d-none");
      notify("info", "Exam not yet started", /* html */ `<p>The exam will start at ${formatDateTime(startTime)}.</p>`);
    } else if (state === "gap") {
      // Inner window over, outer window still open: hide questions until review.
      $examForm.classList.add("d-none");
      notify(
        "warning",
        "Attempt window closed",
        /* html */ `<p>Your attempt ended at ${formatDateTime(endTime)}.</p>
          <p>The questions will be available for review after the exam closes at ${formatDateTime(reviewAt)}.</p>`,
      );
    } else if (state === "preview" && isAllowed) {
      // Allow drafting and reading, but never show checking feedback or Save before grading starts.
      $examForm.classList.remove("d-none");
      await showQuestions(quiz, user);
      notify(
        "info",
        "Preview only",
        /* html */ `<p>You can read and prepare answers now. Check and Save open at <strong>${
          formatDateTime(gradingAt)
        }</strong> and close at ${formatDateTime(endTime)}.</p>`,
      );
    } else if (isAllowed) {
      // running or review; in review the "ended" status renders the questions read-only.
      $notification.innerHTML = "";
      $examForm.classList.remove("d-none");
      await showQuestions(quiz, user);
      showPastSubmissions(quiz, user);
    } else if (isReader) {
      $examForm.classList.remove("d-none");
      await showQuestions(quiz, user);
      notify(
        "info",
        "Reading only",
        /* html */ `<p>You can read the questions, but you cannot submit your own answers.</p>`,
      );
    } else {
      $examForm.classList.add("d-none");
      notify(
        "danger",
        "Not authorized",
        /* html */ `<p>${user.email} is not allowed to take this exam.</p>
          <p>Log in as an authorized user or contact the exam team for assistance.</p>`,
      );
    }
    syncExamControls();
  };

  // Arm the countdown for [innerStart, innerEnd] and render via applyState. Used by both modes.
  const renderExam = async (innerStart, innerEnd, { reviewAt: rAt } = {}) => {
    startTime = innerStart;
    endTime = innerEnd;
    gradingAt = gradingOpens ?? innerStart;
    reviewAt = rAt ?? innerEnd;
    renderedState = undefined;
    countdown({ startTime, endTime, callback });
    await applyState();
  };

  await renderExam(outerStart, outerEnd, { reviewAt: outerEnd });

  // When the user picks an AI, update all Ask AI links
  for (const el of document.querySelectorAll("[data-ai-template]")) {
    el.addEventListener("click", (e) => {
      document.querySelectorAll("[data-ai-template].active").forEach((btn) => btn.classList.remove("active"));
      e.currentTarget.classList.add("active");
      const template = e.currentTarget.dataset.aiTemplate;
      const isClipboard = e.currentTarget.dataset.aiName === "clipboard";
      localStorage.setItem("exam-preferred-ai", e.currentTarget.dataset.aiName);
      askai({
        // Any link that begins with #askai
        selector: '[href$="#askai"]',
        // is transformed into a link using that URL pattern
        href: ({ text, el }) => {
          const promptText = askAiText({ text, el });
          el.dataset.askaiText = promptText;
          if (isClipboard) return "#askai";
          return template.replace("%s", encodeURIComponent(promptText));
        },
        target: isClipboard ? false : "_blank",
      });
    });
  }
  document.addEventListener("click", async (event) => {
    const link = event.target.closest('[href$="#askai"]');
    if (!link || !document.querySelector('[data-ai-name="clipboard"].active')) return;
    event.preventDefault();
    try {
      await copy(link.dataset.askaiText || link.textContent.trim());
      bootstrapAlert({ title: "Copied", body: "Content copied to clipboard.", color: "success" });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unable to copy to clipboard.";
      bootstrapAlert({ title: "Copy failed", body: message, color: "danger" });
    }
  });
  // Activate the preferred AI
  const $preferredAI = document.querySelector(
    `[data-ai-name="${localStorage.getItem("exam-preferred-ai") || "perplexity"}"]`,
  );
  $preferredAI.classList.add("active");
  $preferredAI.click();

  // Allow users to load past answers
  $notification.addEventListener("click", (e) => {
    if (e.target.classList.contains("load-answers")) {
      loadAnswers(saveHistory[e.target.dataset.index].result.answers);
      e.target.textContent = "Loaded";
      e.target.classList.add("btn-success");
      e.target.disabled = true;
    }
  });

  // Callback handles exam state changes and updates UI accordingly
  function callback({ status, time }) {
    if (status == "pending") {
      $countdown.textContent = time < 24 * 60 * 60 * 1000
        ? `Starts in ${formatTime(time)}`
        : `Starts ${formatDateTime(startTime)}`;
    } else if (status == "ended") $countdown.textContent = `Ended at ${formatDateTime(endTime)}`;
    else if (status == "running") {
      const untilGrading = gradingAt - Date.now();
      $countdown.textContent = !isAdmin && untilGrading > 0
        ? (untilGrading < 24 * 60 * 60 * 1000
          ? `Check & Save open in ${formatTime(untilGrading)}`
          : `Check & Save open ${formatDateTime(gradingAt)}`)
        : time < 24 * 60 * 60 * 1000
        ? `${formatTime(time)} left`
        : `Due ${formatDateTime(endTime)}`;
    }
    // Re-check the time band each tick so the view transitions without a reload.
    applyState();
  }
}

let isLoadingQuestions = false;

async function showQuestions(quiz, user) {
  if ((isAllowed || isReader) && !isLoadingQuestions) {
    isLoadingQuestions = true;
    const id = window.location.hash.slice(1);

    // Dynamically import questions and initialize them with user data
    $loadingQuestions.classList.remove("d-none");
    if (id) $loadingQuestions.scrollIntoView({ behavior: "smooth", block: "center" });
    $examForm.classList.remove("d-none");

    // Show the full list of questions on $questions and the question index on $sidebarQuestions
    const elementMap = new Map([
      [$questions, "questions"],
      [$sidebarQuestions, "index"],
    ]);

    questions = (await import(`./exam-${quiz}.js`)).questions;
    let results;
    try {
      results = await questions(user, elementMap);
    } catch (e) {
      $questions.innerHTML = /* html */ `<div class="alert alert-danger" role="alert">
        <h4 class="alert-heading">Error!</h4>
        <p>Sorry, we couldn't load the questions. That's strange.</p>
        <pre>${e.message}

${e.stack}</pre>
        <hr>
        <p class="mb-0">Please contact the exam team for assistance.</p>
      </div>`;
      return;
    }
    questionIds = Object.keys(results);
    $loadingQuestions.classList.add("d-none");
    hljs.highlightAll();
    await addAILinks();
    Object.keys(results).forEach((question) => updateSidebarFeedback(question));

    // If the URL has a valid ID as #... then scroll to it. Else scroll to the top of the page
    if (id) {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: "smooth" });
    } else $body.scrollIntoView();

    // Preview, grading, and review modes update the same controls at each transition.
    syncExamControls();

    // Add validation feedback elements to all form inputs
    $examForm.querySelectorAll(".form-control").forEach((el) => {
      if (!el.parentNode.querySelector(".valid-feedback, .invalid-feedback")) {
        el.insertAdjacentHTML(
          "afterend",
          // Use .comment to hide from Mozilla-Readability, which I use to convert to Markdown via
          // https://tools.s-anand.net/page2md/
          /* html */ `<div class="valid-feedback mb-3 comment">Correct!</div>
            <div class="invalid-feedback mb-3 comment">Incorrect. Try again.</div>`,
        );
      }
    });

    // Show the check/save buttons
    [...$$check, ...$$save, $score, $savedScore].forEach((el) => el.classList.remove("d-none"));

    const collapseTimers = new WeakMap();
    // Persist answers to localStorage on any input change
    $examForm.addEventListener("input", (e) => {
      localStorage.setItem(`exam:${user.email}`, JSON.stringify(Object.fromEntries(new FormData($examForm))));
      unsaved = true;
      // An edited answer is no longer verified, even if it was previously solved.
      const card = e.target.closest("details.solved");
      if (card) {
        clearTimeout(collapseTimers.get(card));
        card.getAnimations().forEach((animation) => animation.cancel());
        card.style.overflow = "";
        card.classList.remove("solved", "was-validated");
        card.querySelector(".solved-badge").classList.add("d-none");
        updateSidebarFeedback(card.dataset.question);
        delete scores[card.dataset.question];
        updateScore();
      }
    });
    window.addEventListener("beforeunload", (e) => unsaved && e.preventDefault());
    setInterval(renderSavedScore, 60 * 1000);

    // Handle check-answer button clicks
    $examForm.addEventListener("click", (e) => {
      const $checkButton = e.target.closest(".check-answer");
      if ($checkButton && (isAdmin || (!isReader && $body.dataset.status === "running"))) {
        if ($checkButton.disabled) return;
        void validateQuestion($checkButton.dataset.question);
      }
    });

    // Restore previously saved answers from localStorage
    loadAnswers(JSON.parse(localStorage.getItem(`exam:${user.email}`) || "{}"));

    // Clicking on check button or submitting the form validates the answers
    const handleCheck = async (e) => {
      e.preventDefault();
      if (isAdmin || (!isReader && $body.dataset.status === "running")) {
        await validate();
      }
    };
    [...$$check].forEach((el) => el.addEventListener("click", handleCheck));
    [...$$save].forEach((el) => el.addEventListener("click", handleSave));
    $examForm.addEventListener("input", (e) => {
      if (singleSubmission && solvedIds.delete(e.target.name)) syncExamControls();
    });
    $examForm.addEventListener("submit", handleCheck);

    const scores = {};
    const validationResults = {};
    let total = 0;
    let max = 0;

    // Validate answers and return scores
    async function validate() {
      const answers = Object.fromEntries(new FormData($examForm));
      const started = Date.now();

      document.querySelectorAll(".check-action").forEach((el) => {
        el.disabled = true;
        el.innerHTML = `<div class="spinner-border spinner-border-sm" role="status"></div> Checking…`;
      });

      try {
        // Show checking feedback for all questions
        for (const question of Object.keys(answers)) {
          $examForm.querySelector(`[data-question="${question}"] .invalid-feedback`).textContent = "Checking...";
          $examForm.querySelector(`[data-question="${question}"] .valid-feedback`).textContent = "Checking...";
          updateSidebarFeedback(question);
        }

        // Evaluate each answer against expected results
        for (const question of Object.keys(answers)) await validateQuestion(question, answers);
        return { answers, scores, total, max };
      } finally {
        await waitAtLeast(started);
        document.querySelectorAll(".check-action").forEach((el) => {
          el.disabled = false;
          el.innerHTML = "Check all";
        });
      }
    }

    function updateScore() {
      total = Object.values(scores).reduce((a, b) => a + b, 0);
      max = Object.values(results).reduce((a, b) => a + b.weight, 0);
      $score.textContent = `Checked: ${formatScore(total)} / ${formatScore(max)}`;
    }

    // Show the per-question marks of a saved submission after a reload.
    restoreMarks = (saved) => {
      for (const [question, value] of Object.entries(saved ?? {})) {
        if (!results[question] || !Number.isFinite(Number(value))) continue;
        const correct = Number(value) > 0;
        scores[question] = correct ? Number(value) : 0;
        validationResults[question] = { correct, score: scores[question], max: results[question].weight };
        const $q = $examForm.querySelector(`[data-question="${question}"]`);
        if (!$q) continue;
        $q.classList.toggle("solved", correct);
        $q.querySelector(".solved-badge")?.classList.toggle("d-none", !correct);
        if (correct) solvedIds.add(question);
        else solvedIds.delete(question);
        $q.open = !correct;
        updateSidebarFeedback(question, correct);
      }
      updateScore();
      if (singleSubmission) syncExamControls();
    };
    if (pendingMarks) restoreMarks(pendingMarks);

    // Validate a single question
    async function validateQuestion(question, answers = null) {
      const $checkButton = $examForm.querySelector(`.check-answer[data-question="${question}"]`);
      $checkButton.innerHTML = `<div class="spinner-border spinner-border-sm" role="status"></div>`;
      $checkButton.disabled = true;

      const scrollOnCollapse = answers == null; // Only follow individual checks, not Check all
      answers = answers ?? Object.fromEntries(new FormData($examForm));
      const answer = answers[question];
      const $q = $examForm.querySelector(`[data-question="${question}"]`);
      const $input = $examForm.querySelector(`[name="${question}"]`);
      clearTimeout(collapseTimers.get($q));
      $q.getAnimations().forEach((animation) => animation.cancel());
      $q.style.overflow = "";

      $q.querySelector(".invalid-feedback").textContent = "Checking...";
      $q.querySelector(".valid-feedback").textContent = "Checking...";
      updateSidebarFeedback(question);

      let expected = results[question].answer ?? null;
      let correct = false;
      let error = "Incorrect. Try again.";
      let validMessage = "Correct";
      let score = 0;

      // Handle three types of answer validation:
      // 1. Function-based validation (async)
      if (typeof expected == "function") {
        try {
          const outcome = await expected(answer);
          // Treat the result as a structured `{ correct, score, message }` descriptor only when it
          // actually carries one of those keys. Any other return value (boolean, a truthy match
          // array, a non-empty string, …) is coerced as a plain truthy = correct, so validators that
          // simply `return someRegex.test(x)` / `return x.match(...)` keep working.
          if (outcome && typeof outcome == "object" && ("correct" in outcome || "score" in outcome)) {
            correct = Boolean(outcome.correct);
            validMessage = outcome.validMessage || outcome.message || validMessage;
            error = outcome.invalidMessage || outcome.error || error;
            score = Number.isFinite(Number(outcome.score))
              ? Number(outcome.score)
              : (correct ? results[question].weight : 0);
          } else {
            correct = Boolean(outcome);
            score = correct ? results[question].weight : 0;
          }
        } catch (e) {
          error = `${e}`;
        }
      } // 2. If the expected answer is null, any non-empty answer is correct
      else if (expected === null) {
        if (answer) correct = true;
        score = correct ? results[question].weight : 0;
      } // 3. Exact match validation
      else {
        correct = answer === expected.toString();
        score = correct ? results[question].weight : 0;
      }

      // Update the scores
      scores[question] = correct ? score : 0;
      validationResults[question] = { correct, score: scores[question], max: results[question].weight };

      // Set the validity of the input
      $q.querySelector(".invalid-feedback").textContent = error;
      $q.querySelector(".valid-feedback").textContent = validMessage;
      $input.setCustomValidity(correct ? "" : "Incorrect answer");
      $q.classList.add("was-validated");
      $checkButton.innerHTML = "Check";
      $checkButton.disabled = false;
      $q.classList.toggle("solved", correct);
      if (correct) solvedIds.add(question);
      else solvedIds.delete(question);
      if (singleSubmission) syncExamControls();
      $q.querySelector(".solved-badge").classList.toggle("d-none", !correct);
      if (correct && $q.open) {
        // Leave the Correct feedback visible, then smoothly reveal the collapsed header.
        collapseTimers.set(
          $q,
          setTimeout(() => {
            if (!$q.isConnected || !$q.classList.contains("solved") || !$q.open) return;
            const summary = $q.querySelector("summary");
            $q.style.overflow = "hidden";
            if (scrollOnCollapse) summary.scrollIntoView({ behavior: "smooth", block: "nearest" });
            const animation = $q.animate(
              [{ height: `${$q.offsetHeight}px` }, { height: `${summary.offsetHeight}px` }],
              { duration: 900, easing: "ease-in-out" },
            );
            animation.onfinish = () => {
              $q.open = false;
              $q.style.overflow = "";
              if (scrollOnCollapse) summary.scrollIntoView({ behavior: "smooth", block: "nearest" });
            };
          }, 1500),
        );
      } else if (!correct) $q.open = true;
      updateSidebarFeedback(question, correct);

      updateScore();

      return correct;
    }

    // Submit answers, then show the score the server actually stored (which may be lower than Checked).
    async function handleSave() {
      if (!isAdmin && (isReader || $body.dataset.status !== "running")) return;
      if (singleSubmission && submissionLocked && !isAdmin) return;
      const started = Date.now();
      $$save.forEach((el) => {
        el.disabled = true;
        el.innerHTML = `<div class="spinner-border spinner-border-sm" role="status"></div> Saving…`;
      });
      $submissionStatus.innerHTML = `<div class="spinner-border" role="status"></div>`;
      try {
        if (singleSubmission) {
          const answers = Object.fromEntries(new FormData($examForm));
          for (const question of Object.keys(results)) {
            try {
              await results[question].answer(answers[question]);
            } catch (error) {
              $submissionStatus.textContent = `${results[question].title}: ${error instanceof Error ? error.message : error}`;
              return;
            }
          }
          if (!window.confirm("You can't resubmit after this. Submit now?")) {
            $submissionStatus.textContent = "Submit cancelled.";
            return;
          }
        }
        const body = await validate();
        $submissionStatus.scrollIntoView({ behavior: "smooth", block: "center" });

        const sent = Object.fromEntries(
          Object.entries(body.answers).map(([id, value]) => [id, IMAGE_DATA_URL.test(value) ? IMAGE_CHECKED : value]),
        );
        const receipt = await callApi("submit", user, { quiz, answers: sent, scores: body.scores });
        if (!Number.isFinite(receipt.total) || !Number.isFinite(receipt.time) || !receipt.scores) {
          throw new Error("Server did not return a confirmed saved score. Reload the page to see whether it was saved.");
        }

        const changes = Object.entries(receipt.adjustments || {}).filter(([, value]) => value.saved < value.checked);
        const alert = document.createElement("div");
        alert.className = `alert alert-${changes.length ? "warning" : "success"}`;
        alert.setAttribute("role", "status");
        const heading = document.createElement("h4");
        heading.className = "alert-heading";
        heading.textContent = `Saved: ${formatScore(receipt.total)} / ${formatScore(receipt.max)}`;
        alert.append(heading);
        if (changes.length) {
          const note = document.createElement("p");
          note.textContent = "The server graded these questions differently from the provisional score:";
          alert.append(note);
          const list = document.createElement("ul");
          for (const [question, { checked, saved }] of changes) {
            const item = document.createElement("li");
            const link = document.createElement("a");
            link.href = `#h${question}`;
            link.textContent = question;
            item.append(link, `: Provisional ${formatScore(checked)} → Saved ${formatScore(saved)}`);
            list.append(item);
          }
          alert.append(list);
        }
        const note = document.createElement("p");
        note.className = "mb-0";
        note.textContent = "Your latest save counts.";
        alert.append(note);
        if (singleSubmission && !isAdmin) $submissionStatus.replaceChildren(submittedNotice(receipt));
        else $submissionStatus.replaceChildren(alert);

        // Update the navbar immediately, even if the separate Recent saves request is slow.
        saveHistory = [{ ...receipt, result: { answers: sent } }, ...(saveHistory || [])].slice(0, HISTORY_ROWS);
        renderSavedScore();
        if (singleSubmission) {
          if (!isAdmin) submissionLocked = true;
          showSubmittedNotice(receipt);
        } else renderRecentSaves();
        unsaved = JSON.stringify(Object.fromEntries(new FormData($examForm))) !== JSON.stringify(body.answers);
      } catch (error) {
        unsaved = true;
        if (error instanceof ApiError && error.code === "AUTH") return signOutExpired();
        const alert = document.createElement("div");
        alert.className = "alert alert-danger";
        alert.setAttribute("role", "alert");
        const heading = document.createElement("h4");
        heading.className = "alert-heading";
        heading.textContent = "Save not confirmed";
        const message = document.createElement("p");
        message.textContent = error instanceof Error ? error.message : String(error);
        const hint = document.createElement("p");
        hint.className = "mb-0";
        hint.textContent = "Your answers remain on this page. Reload to see whether this Save went through before retrying.";
        alert.append(heading, message, hint);
        $submissionStatus.replaceChildren(alert);
      } finally {
        await waitAtLeast(started);
        $$save.forEach((el) => {
          el.disabled = false;
          el.innerHTML = singleSubmission ? "Submit" : "Save";
        });
        if (singleSubmission) syncExamControls();
      }
    }
  }
}

async function addAILinks() {
  $examForm.querySelectorAll("[data-question]").forEach((card) => {
    const footer = card.querySelector(".card-footer");
    if (!footer) return;
    footer.insertAdjacentHTML(
      "beforeend",
      /* html */ `<a class="btn btn-outline-secondary ms-auto ask-question" href="#askai" target="_blank" rel="noopener"><i class="bi bi-magic"></i> Ask AI</a>`,
    );
  });
}

const showHistory = (d, i) =>
  /* html */ `<div class="d-flex align-items-center mt-2">
  <button class="btn btn-sm btn-outline-primary me-2 load-answers" data-bs-toggle="collapse" data-index="${i}">Reload</button>
  Score: ${d.total} / ${d.max}, saved ${new Date(d.time).toLocaleString()}${i == 0 ? " (latest, this counts)" : ""}
</div>`;

const HISTORY_ROWS = 3;

function renderRecentSaves() {
  const data = saveHistory ?? [];
  $notification.innerHTML = /* html */ `<div class="alert alert-success" role="alert">
    <h4 class="alert-heading">Recent saves <small class="text-muted fs-6 fw-light">Most recent (before deadline) is your official score</small></h4>
    ${data.length ? data.map(showHistory).join("") : /* html */ "<p>No recent saves</p>"}
    </div>`;
}

// Show the past submissions
async function showPastSubmissions(quiz, user) {
  $notification.innerHTML = /* html */ `<div class="spinner-border" role="status"></div>`;
  await callApi("status", user, { quiz })
    .then(({ data }) => {
      // An older in-flight history request must not replace a newer confirmed Save receipt.
      if ((saveHistory?.[0]?.time ?? 0) > (data?.[0]?.time ?? 0)) return;
      if (singleSubmission) {
        saveHistory = data;
        renderSavedScore();
        if (data.length) {
          if (!isAdmin) submissionLocked = true;
          loadAnswers(data[0].result?.answers ?? {});
          pendingMarks = data[0].result?.scores ?? null;
          if (pendingMarks) restoreMarks?.(pendingMarks);
          syncExamControls();
          showSubmittedNotice(data[0]);
        } else $notification.innerHTML = "";
        return;
      }
      saveHistory = data;
      renderRecentSaves();
      renderSavedScore();
    })
    .catch((error) => {
      if (error instanceof ApiError && error.code === "AUTH") return signOutExpired();
      console.warn("Could not load private save history", error);
      if (error instanceof ApiError && error.code === "NOT_CONFIGURED") {
        $notification.innerHTML = /* html */ `<div class="alert alert-warning" role="alert">
          <h4 class="alert-heading">Submissions not configured yet</h4>
          <p class="mb-0">You can check your answers, but they can't be saved or submitted until the exam team sets up the submission server.</p>
        </div>`;
        return;
      }
      $notification.textContent = "Recent saves unavailable. Reload the page or log out and sign in again.";
    });
}

function signOutExpired() {
  window.alert("Your sign-in has expired. Your answers are kept on this page. Sign in again to continue.");
  logout();
}

function submittedNotice({ time, total, max }) {
  const el = document.createElement("div");
  el.className = "alert alert-success";
  el.setAttribute("role", "status");
  const score = Number.isFinite(Number(total)) && Number.isFinite(Number(max)) ? ` Score: ${Number(total)} / ${Number(max)}.` : "";
  el.innerHTML = /* html */ `<h4 class="alert-heading">Submitted on ${formatDateTime(new Date(time))}</h4>
    <p class="mb-0">${isAdmin ? "Admin: you can submit again to test." : "You can't resubmit."}${score}</p>`;
  return el;
}

function showSubmittedNotice(submission) {
  $notification.replaceChildren(submittedNotice(submission));
}

function loadAnswers(answers) {
  for (const [question, answer] of Object.entries(answers)) {
    const $input = $examForm.querySelector(`[name="${question}"]`);
    if ($input && $input.type != "file") {
      $input.value = answer;
      if ($input.dataset.faceMorphOrder !== undefined || $input.type == "hidden") $input.dispatchEvent(new Event("change"));
    }
  }
}
