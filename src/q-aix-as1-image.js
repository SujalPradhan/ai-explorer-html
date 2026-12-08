import imageQuestion from "./aix-image-question.js";

export default function({ user, weight = 1 }) {
  const id = "q-aix-as1-image";
  const title = "Upload App Image";
  const label = "Upload your preview or interface image of your application.";
  const alt = "Preview of your uploaded app image";
  return imageQuestion({ user, weight, id, title, label, alt, linkName: "q-aix-as1-link" });
}
