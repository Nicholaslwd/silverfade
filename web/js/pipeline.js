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
import { applyColorTable } from "./colorTable.js";
import { applyColorPass } from "./pixelPass.js";
import {
  applyChromaticAberration,
  applySoftness,
  applyGlow,
  effectReach,
  makeGlowLayer,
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

// Everything that reads neighbouring pixels, for a photo or a part of one.
// `live` uses the fast color table, for updates while a slider is moving.
function renderPixels(source, width, height, settings, frame, live = false) {
  const ctx = getPixelContext(width, height);
  ctx.drawImage(source, -frame.x, -frame.y);

  const imageData = ctx.getImageData(0, 0, width, height);
  const applyColors = live ? applyColorTable : applyColorPass;
  applyColors(imageData, {
    profile: settings.profile,
    strength: settings.strength,
    ageAmount: settings.age,
    dyeShiftStrength: settings.dyeShiftStrength,
    levels: settings.levels,
    saturation: settings.saturation
  });
  ctx.putImageData(imageData, 0, 0);

  applyChromaticAberration(ctx, width, height, settings.chromaticAberration, frame);
  applySoftness(ctx, width, height, settings.softness, frame);
  return pixelCanvas;
}

function applyOverlays(ctx, width, height, settings, glowLayer) {
  applyGlow(ctx, width, height, settings.glow, glowLayer);
  applyLightLeaks(ctx, width, height, settings.lightLeaks);
  applyAgeOverlay(ctx, width, height, settings.age);
}

export function render(source, dest, settings, live = false) {
  const { width, height } = source;
  const pixels = renderPixels(source, width, height, settings, { x: 0, y: 0, width, height }, live);
  dest.width = width;
  dest.height = height;
  const ctx = dest.getContext("2d");
  ctx.drawImage(pixels, 0, 0);
  applyOverlays(ctx, width, height, settings);
  return dest;
}

// Renders just `region` of the photo, matching what a full render shows there.
// Glow depends on the whole photo, so its layer comes from the small preview.
export function renderRegion(source, dest, settings, region, glowLayer) {
  const { width, height } = source;
  const reach = effectReach(source, settings);
  const x = Math.max(0, region.x - reach);
  const y = Math.max(0, region.y - reach);
  const right = Math.min(width, region.x + region.width + reach);
  const bottom = Math.min(height, region.y + region.height + reach);
  const pixels = renderPixels(source, right - x, bottom - y, settings, { x, y, width, height });

  dest.width = region.width;
  dest.height = region.height;
  const ctx = dest.getContext("2d");
  ctx.drawImage(pixels, x - region.x, y - region.y);
  ctx.translate(-region.x, -region.y);
  applyOverlays(ctx, width, height, settings, glowLayer);
  return dest;
}

export function glowLayerFor(preview, settings) {
  const { width, height } = preview;
  const pixels = renderPixels(preview, width, height, settings, { x: 0, y: 0, width, height });
  return makeGlowLayer(pixels, width, height);
}
