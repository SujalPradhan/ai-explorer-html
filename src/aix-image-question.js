import { html } from "https://cdn.jsdelivr.net/npm/lit-html@3/lit-html.js";
import { appIdFromLink, screenshotShowsLink, screenshotShowsMakeScenario } from "./aix-screenshot-match.js";

const TYPES = ["image/png", "image/jpeg", "image/webp"];
const MAX_SIDE = 1024;
const MAX_CHARS = 150 * 1024;

const decode = (file) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That file could not be read as an image."));
    };
    img.src = url;
  });

/** Resizes within 1024x1024 (never upscaling) and steps quality and size down to fit 150 KB. */
export async function compress(img, maxChars = MAX_CHARS) {
  let scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  for (let round = 0; round < 8; round++) {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    let type = "image/webp";
    if (!canvas.toDataURL(type).startsWith("data:image/webp")) type = "image/jpeg";
    for (const quality of [0.8, 0.7, 0.6, 0.5, 0.4]) {
      const dataUrl = canvas.toDataURL(type, quality);
      if (dataUrl.length <= maxChars) return dataUrl;
    }
    scale *= 0.8;
  }
  throw new Error("The image is too complex to shrink under 150 KB. Try a smaller screenshot.");
}

export const NEED_LINK = "Add your AI Studio app link first.";
export const NO_MATCH =
  "We couldn't find your app link in this screenshot. Take a desktop screenshot that includes the browser address bar showing your AI Studio app link, then upload it again.";
export const NO_MATCH_MAKE =
  "We couldn't find your Make.com scenario in this screenshot. Take a desktop screenshot that includes the browser address bar showing your scenario (make.com/.../scenarios/...), then upload it again.";
export const OCR_FAILED = "Screenshot check could not load. Check your connection and try again.";
export const NEED_UPLOAD = "Upload your screenshot again so we can check it against your link.";

/**
 * With `linkName`, the image only counts once its address bar text shows the app id of that link answer.
 * With `makeScenario`, it only counts once the address bar text shows a Make.com scenario URL.
 */
export default async function({ user, weight = 1, id, title, label, alt, linkName, makeScenario }) {
  const checked = Boolean(linkName || makeScenario);
  let ocr = null; // { text } once read, { failed: true } when OCR could not run
  const linkValue = () => document.querySelector(`[name="${linkName}"]`)?.value ?? "";
  const mismatch = () => {
    if (!checked) return "";
    if (linkName && !appIdFromLink(linkValue())) return NEED_LINK;
    if (!ocr) return NEED_UPLOAD;
    if (ocr.failed) return OCR_FAILED;
    if (makeScenario) return screenshotShowsMakeScenario(ocr.text) ? "" : NO_MATCH_MAKE;
    return screenshotShowsLink(ocr.text, linkValue()) ? "" : NO_MATCH;
  };
  const $ = (selector) => document.querySelector(`[data-question="${id}"] ${selector}`);

  const status = (text, kind = "muted") => {
    const el = $(".upload-status");
    el.className = `upload-status small mt-2 text-${kind}`;
    el.textContent = text;
  };
  const show = (dataUrl) => {
    const img = $(".upload-preview");
    img.classList.toggle("d-none", !dataUrl);
    if (dataUrl) img.src = dataUrl;
    else img.removeAttribute("src");
  };
  const setValue = (value) => {
    const hidden = $(`input[name="${id}"]`);
    hidden.value = value;
    hidden.dispatchEvent(new Event("input", { bubbles: true }));
  };

  const onFile = async (event) => {
    const file = event.target.files[0];
    ocr = null;
    event.target.setCustomValidity("");
    setValue("");
    show("");
    if (!file) return status("");
    if (!TYPES.includes(file.type)) return status("Only PNG, JPEG or WebP images are allowed.", "danger");
    status(checked ? "Checking your screenshot..." : "Processing…");
    try {
      const img = await decode(file);
      if (checked) {
        try {
          const { readAddressBar } = await import("./aix-screenshot-ocr.js");
          ocr = { text: await readAddressBar(img) };
        } catch {
          ocr = { failed: true };
          event.target.value = "";
        }
      }
      const dataUrl = await compress(img);
      show(dataUrl);
      setValue(dataUrl);
      const problem = mismatch();
      if (problem) status(problem, "danger");
      else status(`Ready (${Math.round(dataUrl.length / 1024)} KB).${linkName ? " Screenshot matches your link." : makeScenario ? " Make.com scenario found." : ""}`, "success");
    } catch (error) {
      status(error.message, "danger");
    }
  };

  const onValue = (event) => {
    const value = event.target.value;
    if (!value.startsWith("image:")) {
      show(value);
      if (value) status("Image ready.", "success");
      return;
    }
    status("Submitted image.", "success");
  };

  const question = html`
    <label for="${id}-file" class="form-label">
      ${label} PNG, JPEG or WebP.
    </label>
    <input class="form-control" id="${id}-file" type="file" accept="image/png,image/jpeg,image/webp" @change=${onFile} />
    <input type="hidden" name="${id}" @change=${onValue} />
    <div class="upload-status small mt-2 text-muted" role="status"></div>
    <img class="upload-preview d-none mt-2 img-thumbnail" alt="${alt}" style="max-width: 100%; max-height: 320px" />
  `;
  if (linkName) {
    document.addEventListener("input", (event) => {
      if (event.target.name !== linkName || !ocr) return;
      const hidden = $(`input[name="${id}"]`);
      if (!hidden.value) return;
      const problem = mismatch();
      status(problem || "Screenshot matches your link. Check this question again.", problem ? "danger" : "success");
      hidden.dispatchEvent(new Event("input", { bubbles: true }));
    });
  }
  const answer = async (value) => {
    if (!/^data:image\/(webp|jpeg|png);base64,/.test(String(value ?? ""))) throw new Error("Upload an image first.");
    const problem = mismatch();
    $(`input[type="file"]`)?.setCustomValidity(problem);
    if (problem) {
      status("");
      throw new Error(problem);
    }
    return true;
  };
  return { id, title, weight, question, answer };
}
