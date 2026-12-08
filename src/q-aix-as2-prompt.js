import promptQuestion from "./aix-prompt-question.js";

export default function({ weight = 1 }) {
  const id = "q-aix-as2-prompt";
  const title = "Add prompt text";
  const label = "Paste the prompt you used.";
  return promptQuestion({ weight, id, title, label });
}
