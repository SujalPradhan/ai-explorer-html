import linkQuestion from "./aix-link-question.js";
import { checkNotebookLmLink } from "./aix-link-rules.js";

export default function({ weight = 1 }) {
  const id = "q-aix-as2-link";
  const title = "Add NotebookLM link";
  const label = "Paste your NotebookLM link in the box and give viewer access for chanda.akshayratna@straive.com.";
  return linkQuestion({ weight, id, title, label, check: checkNotebookLmLink });
}
