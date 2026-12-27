// Full-size render for Save. Runs in a worker, or on the page as a fallback.

import { createCanvas, decodeForExport } from "./canvas.js";
import { render } from "./pipeline.js";

const JPEG = { type: "image/jpeg", quality: 0.92 };

export async function exportPhoto(file, settings) {
  const source = await decodeForExport(file);
  const output = render(source, createCanvas(source.width, source.height), settings);
  source.close?.();
  if (output.convertToBlob) return output.convertToBlob(JPEG);
  return new Promise((resolve, reject) => {
    output.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("JPEG encoding failed"))),
      JPEG.type,
      JPEG.quality
    );
  });
}
