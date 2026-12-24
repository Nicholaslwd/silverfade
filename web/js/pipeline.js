// Orchestrates a full render: pixel pass, then the spatial effects, in a
// fixed order. Used for both the live (downscaled) preview and the full
// resolution export - same function, different canvas sizes.

import { applyColorPass } from "./pixelPass.js";
import {
  applyChromaticAberration,
  applyGlow,
  applyLightLeaks,
  applyAgeOverlay
} from "./effects.js";

export function render(sourceCanvas, destCanvas, settings) {
  const width = sourceCanvas.width;
  const height = sourceCanvas.height;
  destCanvas.width = width;
  destCanvas.height = height;

  const ctx = destCanvas.getContext("2d");
  ctx.drawImage(sourceCanvas, 0, 0);

  const imageData = ctx.getImageData(0, 0, width, height);
  applyColorPass(imageData, {
    profile: settings.profile,
    strength: settings.strength,
    grainAmount: settings.grain,
    grainStyle: settings.grainStyle,
    ageAmount: settings.age,
    dyeShiftStrength: settings.dyeShiftStrength
  });
  ctx.putImageData(imageData, 0, 0);

  applyChromaticAberration(ctx, width, height, settings.chromaticAberration);
  applyGlow(ctx, width, height, settings.glow);
  applyLightLeaks(ctx, width, height, settings.lightLeaks);
  applyAgeOverlay(ctx, width, height, settings.age);

  return destCanvas;
}
