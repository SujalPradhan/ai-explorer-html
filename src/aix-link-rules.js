const parse = (value) => {
  try {
    return new URL(String(value ?? "").trim());
  } catch {
    return null;
  }
};

export const HTTPS_ERROR = "Enter a full link that starts with https://";
export const AI_STUDIO_ERROR = "Paste your AI Studio app link, e.g. https://ai.studio/apps/<app id>";
export const NOTEBOOKLM_ERROR = "Paste your NotebookLM link, e.g. https://notebooklm.google.com/notebook/<notebook id>";

/** Returns an error message, or "" when the value is a valid https link. */
export const checkHttpsLink = (value) => {
  const url = parse(value);
  return url && url.protocol === "https:" && url.hostname.includes(".") ? "" : HTTPS_ERROR;
};

const checkPathLink = (value, hosts, prefix, error, skipSegment = "") => {
  const url = parse(value);
  if (!url || url.protocol !== "https:" || !hosts.includes(url.hostname)) return error;
  const rest = url.pathname.startsWith(prefix) ? url.pathname.slice(prefix.length) : "";
  const segments = rest.split("/").filter(Boolean);
  if (segments[0] === skipSegment) segments.shift();
  return segments.length ? "" : error;
};

export const checkAiStudioLink = (value) =>
  checkPathLink(value, ["ai.studio", "aistudio.google.com"], "/apps/", AI_STUDIO_ERROR, "drive");

export const checkNotebookLmLink = (value) =>
  checkPathLink(value, ["notebooklm.google.com", "notebook.google.com"], "/notebook/", NOTEBOOKLM_ERROR);

export const MAX_PROMPT_CHARS = 10000;

export const checkPrompt = (value) => {
  const text = String(value ?? "");
  if (!text.trim()) return "Paste the prompt you used.";
  if (text.length > MAX_PROMPT_CHARS) return `The prompt is too long. Keep it under ${MAX_PROMPT_CHARS.toLocaleString("en-US")} characters.`;
  return "";
};
