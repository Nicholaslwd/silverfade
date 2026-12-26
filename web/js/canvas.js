// Canvas helpers that work both on the page and inside a worker.

export function createCanvas(width, height) {
  if (typeof document === "undefined") return new OffscreenCanvas(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function fitCanvasToPixelBudget(source, maxPixels) {
  const scale = Math.min(1, Math.sqrt(maxPixels / (source.width * source.height)));
  const width = Math.max(1, Math.round(source.width * scale));
  const height = Math.max(1, Math.round(source.height * scale));
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(source, 0, 0, width, height);
  return canvas;
}

// iOS keeps EXIF rotation in the file, so portrait photos need this option.
export function decodePhoto(file) {
  return createImageBitmap(file, { imageOrientation: "from-image" });
}
