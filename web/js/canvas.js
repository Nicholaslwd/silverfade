// Canvas helpers that work both on the page and inside a worker.

export function createCanvas(width, height) {
  if (typeof document === "undefined") return new OffscreenCanvas(width, height);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

// iOS Safari before 18 caps a canvas at 4096x4096 (~16.78M px) and returns a
// blank image above that instead of an error. 12MP iPhone photos fit as they are.
export const EXPORT_MAX_PIXELS = 16_000_000;

export function fitSize({ width, height }, maxPixels) {
  const scale = Math.min(1, Math.sqrt(maxPixels / (width * height)));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale))
  };
}

export function fitCanvasToPixelBudget(source, maxPixels) {
  const { width, height } = fitSize(source, maxPixels);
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

// The photo at the size it will be saved.
export async function decodeForExport(file) {
  const bitmap = await decodePhoto(file);
  if (bitmap.width * bitmap.height <= EXPORT_MAX_PIXELS) return bitmap;
  const canvas = fitCanvasToPixelBudget(bitmap, EXPORT_MAX_PIXELS);
  bitmap.close();
  return canvas;
}
