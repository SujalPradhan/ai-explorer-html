import { html } from "https://cdn.jsdelivr.net/npm/lit-html@3/lit-html.js";

export default async function({ weight = 1 }) {
  const id = "q-aix-p1-link";
  const title = "Project link";
  const question = html`
    <p>Placeholder question. The real questions will replace it.</p>
    <label for="${id}" class="form-label">Paste the link to your project.</label>
    <input class="form-control" id="${id}" name="${id}" type="url" placeholder="https://" autocomplete="off" />
  `;
  const answer = async (value) => {
    let url;
    try {
      url = new URL(String(value ?? "").trim());
    } catch {
      throw new Error("Enter a full link that starts with https://");
    }
    if (url.protocol !== "https:" || !url.hostname.includes(".")) {
      throw new Error("Enter a full link that starts with https://");
    }
    return true;
  };
  return { id, title, weight, question, answer };
}
