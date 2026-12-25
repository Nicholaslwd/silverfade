// Runs renders off the page's thread so the sliders keep moving.

import { createCanvas } from "./canvas.js";
import { exportPhoto } from "./exportPhoto.js";
import { render } from "./pipeline.js";

let source = null;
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
    }
    render(source, output, data.settings);
    const bitmap = output.transferToImageBitmap();
    self.postMessage({ result: bitmap }, [bitmap]);
  } catch (err) {
    self.postMessage({ error: String(err) });
  }
};
