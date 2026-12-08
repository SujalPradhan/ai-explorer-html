/* globals google */

import jwt_decode from "https://cdn.jsdelivr.net/npm/jwt-decode@3/build/jwt-decode.esm.js";
import { html, render } from "https://cdn.jsdelivr.net/npm/lit-html@3/lit-html.js";
import { GOOGLE_CLIENT_ID } from "../config.js";
import { isExpired } from "./api.js";

/**
 * @fileoverview Authentication module providing Google Sign-In integration and user session management
 * using JWT tokens and local storage.
 *
 * @example
 * import { login } from './login.js';
 *
 * // Initialize login in a container element
 * const loginContainer = document.querySelector('#login-container');
 * const user = login(loginContainer);
 *
 * if (user) {
 *   console.log('Logged in user:', user.email);
 * } else {
 *   console.log('User not logged in');
 * }
 *
 * @module login
 */

export function logout() {
  localStorage.removeItem("user");
  location.reload();
}

/**
 * Handles the login process using Google Sign-In.
 * This function checks if a user is already logged in, and if not, renders
 * a Google Sign-In button. If a user is logged in, it displays their email
 * and a logout option.
 *
 * @param {HTMLElement} $login - Element representing the login container in the DOM.
 * @param {Object} params - Additional login parameters
 * @param {string} params.quiz - The quiz name
 * @returns {Object|null} The user object if logged in, null otherwise.
 */
export function login($login) {
  // Attempt to retrieve the user from local storage
  let user = JSON.parse(localStorage.getItem("user") || "null");
  if (user && (!user.idToken || isExpired(user))) {
    localStorage.removeItem("user");
    user = null;
  }

  if (!user) {
    // User is not logged in, render Google Sign-In button
    render(html`<div id="googleSignInButton" class="mx-auto" style="max-width: 200px"></div>`, $login);

    // Initialize Google Sign-In
    google.accounts.id.initialize({
      client_id: GOOGLE_CLIENT_ID,
      callback: async (response) => {
        user = { ...jwt_decode(response.credential), idToken: response.credential };
        localStorage.setItem("user", JSON.stringify(user));
        location.reload();
      },
    });

    // Render the Google Sign-In button
    google.accounts.id.renderButton(document.getElementById("googleSignInButton"), {
      theme: "filled_black",
      size: "large",
      shape: "pill",
      logo_alignment: "left",
    });
  } else {
    // User is logged in, display their email and logout option
    render(
      html`
        <div id="logged-in-email" class="mb-3">You are logged in as <strong>${user.email}</strong>.</div>
        <div class="mb-3">
          <button
            class="btn btn-sm btn-outline-danger"
            @click=${logout}
          >
            Logout
          </button>
        </div>
      `,
      $login,
    );
  }

  return user;
}
