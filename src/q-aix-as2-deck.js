import linkQuestion from "./aix-link-question.js";

export default function({ weight = 1 }) {
  const id = "q-aix-as2-deck";
  const title = "Upload Straive Format Deck";
  const label = "Upload your deck to Google Drive (or Google Slides) and paste its share link in the box. Give viewer access for chanda.akshayratna@straive.com.";
  return linkQuestion({ weight, id, title, label });
}
