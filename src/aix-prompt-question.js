import { html } from "https://cdn.jsdelivr.net/npm/lit-html@3/lit-html.js";
import { checkPrompt } from "./aix-link-rules.js";

export default async function({ weight = 1, id, title, label }) {
  const question = html`
    <label for="${id}" class="form-label">
      ${label}
    </label>
    <textarea class="form-control" id="${id}" name="${id}" rows="6" autocomplete="off"></textarea>
  `;
  const answer = async (value) => {
    const error = checkPrompt(value);
    if (error) throw new Error(error);
    return true;
  };
  return { id, title, weight, question, answer };
}
