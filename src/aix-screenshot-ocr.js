const SCRIPT = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
const LANG_PATH = "https://cdn.jsdelivr.net/npm/@tesseract.js-data/eng@1.0.0/4.0.0_best_int";
const BAND = 0.15;
const UPSCALE = 2;
const MAX_CANVAS_WIDTH = 4000;
const MIN_TEXT = 8;

let loading;
const loadTesseract = () => {
  loading ??= new Promise((resolve, reject) => {
    if (window.Tesseract) return resolve(window.Tesseract);
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.onload = () => (window.Tesseract ? resolve(window.Tesseract) : reject(new Error("Tesseract missing")));
    script.onerror = () => reject(new Error("Tesseract failed to load"));
    document.head.append(script);
  }).catch((error) => {
    loading = null;
    throw error;
  });
  return loading;
};

const topBand = (img) => {
  const scale = Math.min(UPSCALE, MAX_CANVAS_WIDTH / img.naturalWidth);
  const height = Math.max(1, Math.round(img.naturalHeight * BAND));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d");
  context.imageSmoothingQuality = "high";
  context.drawImage(img, 0, 0, img.naturalWidth, height, 0, 0, canvas.width, canvas.height);
  return canvas;
};

/** Reads the text in the top 15% of the original image (the browser address bar). */
export async function readAddressBar(img) {
  const Tesseract = await loadTesseract();
  const worker = await Tesseract.createWorker("eng", 1, { langPath: LANG_PATH });
  try {
    const band = topBand(img);
    await worker.setParameters({ tessedit_pageseg_mode: "11" });
    const { data } = await worker.recognize(band);
    if (data.text.trim().length >= MIN_TEXT) return data.text;
    await worker.setParameters({ tessedit_pageseg_mode: "6" });
    return (await worker.recognize(band)).data.text;
  } finally {
    await worker.terminate();
  }
}
