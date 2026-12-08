import { html } from "https://cdn.jsdelivr.net/npm/lit-html@3/lit-html.js";
import { checkHttpsLink } from "./aix-link-rules.js";

export default async function({ weight = 1, id, title, label, check = checkHttpsLink }) {
  const question = html`
    <label for="${id}" class="form-label">
      ${label}
    </label>
    <input class="form-control" id="${id}" name="${id}" type="url" placeholder="https://" autocomplete="off" />
  `;
  const answer = async (value) => {
    const error = check(value);
    if (error) throw new Error(error);
    return true;
  };
  return { id, title, weight, question, answer };
}
