// Orchestrates a full render: pixel pass, then the spatial effects, in a
// fixed order. Used for both the live (downscaled) preview and the full
// resolution export - same function, different canvas sizes.
//
// Two canvases, not one: mobile Safari (and Chrome) back a canvas with a
// GPU surface by default, which makes getImageData/putImageData force an
// expensive GPU->CPU readback sync on every call - invisible in a desktop
// benchmark but a real stall on a phone. `{ willReadFrequently: true }`
// fixes that by using a CPU-resident buffer instead, but it also disables
// GPU acceleration for *everything else* done on that same context - so a
// context doing both pixel work AND the drawImage/gradient-based spatial
// effects (glow, light leaks, age vignette) would just move the cost
// around. Pixel work (color pass, chromatic aberration, softness) happens on a
// dedicated, reused `willReadFrequently` canvas; the GPU-accelerated
// `destCanvas` is reserved for the drawImage/gradient effects only.

import { createCanvas } from "./canvas.js";
import { applyColorPass } from "./pixelPass.js";
import {
  applyChromaticAberration,
  applySoftness,
  applyGlow,
  applyLightLeaks,
  applyAgeOverlay
} from "./effects.js";

let pixelCanvas = null;
let pixelCtx = null;

function getPixelContext(width, height) {
  if (!pixelCanvas) {
    pixelCanvas = createCanvas(width, height);
    pixelCtx = pixelCanvas.getContext("2d", { willReadFrequently: true });
  }
  if (pixelCanvas.width !== width || pixelCanvas.height !== height) {
    pixelCanvas.width = width;
    pixelCanvas.height = height;
  }
  return pixelCtx;
}

export function render(sourceCanvas, destCanvas, settings) {
  const width = sourceCanvas.width;
  const height = sourceCanvas.height;

  const pctx = getPixelContext(width, height);
  pctx.drawImage(sourceCanvas, 0, 0);

  const imageData = pctx.getImageData(0, 0, width, height);
  applyColorPass(imageData, {
    profile: settings.profile,
    strength: settings.strength,
    ageAmount: settings.age,
    dyeShiftStrength: settings.dyeShiftStrength,
    levels: settings.levels
  });
  pctx.putImageData(imageData, 0, 0);

  applyChromaticAberration(pctx, width, height, settings.chromaticAberration);
  applySoftness(pctx, width, height, settings.softness);

  destCanvas.width = width;
  destCanvas.height = height;
  const ctx = destCanvas.getContext("2d");
  ctx.drawImage(pixelCanvas, 0, 0);

  applyGlow(ctx, width, height, settings.glow);
  applyLightLeaks(ctx, width, height, settings.lightLeaks);
  applyAgeOverlay(ctx, width, height, settings.age);

  return destCanvas;
}
