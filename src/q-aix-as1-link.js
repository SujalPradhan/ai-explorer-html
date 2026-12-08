import linkQuestion from "./aix-link-question.js";
import { checkAiStudioLink } from "./aix-link-rules.js";

export default function({ weight = 1 }) {
  const id = "q-aix-as1-link";
  const title = "Add App link";
  const label = "Paste your AI Studio app link in the box and give viewer access for chanda.akshayratna@straive.com.";
  return linkQuestion({ weight, id, title, label, check: checkAiStudioLink });
}
