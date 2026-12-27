// Runs renders off the page's thread so the sliders keep moving.

import { createCanvas, fitCanvasToPixelBudget } from "./canvas.js";
import { exportPhoto } from "./exportPhoto.js";
import { render } from "./pipeline.js";

// For live updates that would be too slow at the full preview size.
const SMALL_PIXELS = 100_000;

let source = null;
let smallSource = null;
const output = createCanvas(1, 1);

self.onmessage = async ({ data }) => {
  try {
    if (data.file) {
      self.postMessage({ result: await exportPhoto(data.file, data.settings) });
      return;
    }
    if (data.source) {
      source?.close();
      source = data.source;
      smallSource = null;
    }
    if (data.small) smallSource ??= fitCanvasToPixelBudget(source, SMALL_PIXELS);
    render(data.small ? smallSource : source, output, data.settings, data.live);
    const bitmap = output.transferToImageBitmap();
    self.postMessage({ result: bitmap }, [bitmap]);
  } catch (err) {
    self.postMessage({ error: String(err) });
  }
};
