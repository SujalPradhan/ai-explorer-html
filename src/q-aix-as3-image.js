import imageQuestion from "./aix-image-question.js";

export default function({ user, weight = 1 }) {
  const id = "q-aix-as3-image";
  const title = "Add Agent screenshot";
  const label = "Upload your Agent image.";
  const alt = "Preview of your uploaded agent screenshot";
  return imageQuestion({ user, weight, id, title, label, alt, makeScenario: true });
}
