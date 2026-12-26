// Full-size render for Save. Runs in a worker, or on the page as a fallback.

import { createCanvas, decodePhoto, fitCanvasToPixelBudget } from "./canvas.js";
import { render } from "./pipeline.js";

// iOS Safari before 18 caps a canvas at 4096x4096 (~16.78M px) and returns a
// blank image above that instead of an error. 12MP iPhone photos fit as they are.
const EXPORT_MAX_PIXELS = 16_000_000;
const JPEG = { type: "image/jpeg", quality: 0.92 };

export async function exportPhoto(file, settings) {
  const bitmap = await decodePhoto(file);
  const source = fitCanvasToPixelBudget(bitmap, EXPORT_MAX_PIXELS);
  bitmap.close();
  const output = render(source, createCanvas(source.width, source.height), settings);
  if (output.convertToBlob) return output.convertToBlob(JPEG);
  return new Promise((resolve, reject) => {
    output.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("JPEG encoding failed"))),
      JPEG.type,
      JPEG.quality
    );
  });
}
