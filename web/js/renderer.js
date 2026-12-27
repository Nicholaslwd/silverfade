// Sends renders to background threads: one long-lived worker for the preview,
// and a temporary one per save so editing continues while a photo is saved.
// Browsers without worker canvases (iOS before 16.4) render on the page instead.

import { createCanvas } from "./canvas.js";
import { exportPhoto } from "./exportPhoto.js";
import { render } from "./pipeline.js";

let workersAvailable = supportsWorkerCanvas();
let previewWorker = null;
let sentSource = null;

function supportsWorkerCanvas() {
  try {
    return typeof Worker !== "undefined" && !!new OffscreenCanvas(1, 1).getContext("2d");
  } catch {
    return false;
  }
}

function startWorker() {
  return new Worker(new URL("./renderWorker.js", import.meta.url), { type: "module" });
}

// Null where workers can't draw; the magnifier then shows the preview enlarged.
export function startLoupeWorker() {
  if (!workersAvailable) return null;
  return new Worker(new URL("./loupeWorker.js", import.meta.url), { type: "module" });
}

// Each worker handles one request at a time.
export function request(worker, message, transfer = []) {
  return new Promise((resolve, reject) => {
    worker.onmessage = ({ data }) => (data.error ? reject(new Error(data.error)) : resolve(data.result));
    worker.onerror = (event) => reject(new Error(event.message || "Worker failed"));
    worker.postMessage(message, transfer);
  });
}

export async function renderPreview(source, settings) {
  if (workersAvailable) {
    try {
      previewWorker ??= startWorker();
      if (source === sentSource) return await request(previewWorker, { settings });
      const copy = await createImageBitmap(source);
      const result = await request(previewWorker, { source: copy, settings }, [copy]);
      sentSource = source;
      return result;
    } catch (err) {
      console.warn("Background rendering failed, using the page instead.", err);
      previewWorker?.terminate();
      workersAvailable = false;
    }
  }
  return render(source, createCanvas(source.width, source.height), settings);
}

export async function renderExport(file, settings) {
  if (!workersAvailable) return exportPhoto(file, settings);
  const worker = startWorker();
  try {
    return await request(worker, { file, settings });
  } finally {
    worker.terminate(); // frees the full-size buffers, which iOS is short of
  }
}
