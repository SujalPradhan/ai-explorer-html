import { APPS_SCRIPT_URL, isConfigured } from "../config.js";

export class ApiError extends Error {
  constructor(message, code = "ERROR") {
    super(message);
    this.code = code;
  }
}

export const isExpired = (user) => Boolean(user?.exp) && user.exp * 1000 <= Date.now();

/**
 * Calls the Apps Script web app. A text/plain body keeps the request free of a CORS preflight.
 * Rejects with ApiError: NOT_CONFIGURED (no deployment URL), AUTH (token expired or rejected), or the server's code.
 */
export async function callApi(action, user, payload = {}) {
  if (!isConfigured()) {
    throw new ApiError("Submissions not configured yet. The exam team has not set the submission server URL.", "NOT_CONFIGURED");
  }
  if (!user?.idToken || isExpired(user)) throw new ApiError("Your sign-in has expired. Sign in again.", "AUTH");
  let response;
  try {
    response = await fetch(APPS_SCRIPT_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ ...payload, action, idToken: user.idToken }),
      redirect: "follow",
    });
  } catch (error) {
    throw new ApiError(`Could not reach the submission server (${error.message}). Check your connection and retry.`, "NETWORK");
  }
  let data;
  try {
    data = await response.json();
  } catch {
    throw new ApiError(`The submission server returned HTTP ${response.status} instead of JSON. Please retry.`, "BAD_RESPONSE");
  }
  if (data.error) throw new ApiError(data.error, data.code);
  return data;
}
