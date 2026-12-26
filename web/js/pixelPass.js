// Single per-pixel pass: everything that is a pure function of a pixel's own
// value (no neighboring pixels, no position) lives here for performance - one
// getImageData/putImageData round trip instead of several.
//
// Order per pixel:
//   1. film base - holds back strong color and moves black and white points
//      toward a color print, so looks start from a print-like image rather
//      than a phone's. The tone part is merged into the profile's curves.
//      See notes/spec.md "The film base".
//      The Saturation slider acts here, before the look, so the look's own
//      tints (cream whites, cool shadows) stay when color is turned down.
//   2. tone curve (per profile)
//   3. split tone (shadow/highlight color cast, per profile)
//   4. saturation (uniform + hue-selective, per profile)
//   5. strength blend back toward the untouched original
//   6. age fade: uniform baseline (paper yellowing + contrast/saturation
//      loss) always applied, plus a decade-scaled cyan-fades-first
//      red-up/green-blue-down asymmetry on top - see ERAS in presets.js
//   7. levels (darks/mids/highs), last so it adjusts the finished tones
//
// Softness (optical/print blur) is NOT here - it's a spatial blur, not a
// function of a pixel's own value, so it lives in effects.js instead.

import { buildLevelsLUT, compileProfile, applySaturation, applySmoothHues, clampByte } from "./colorMath.js";

// How hard strong colors are held back, as print dyes do. Weak colors, including
// most skin, barely change; the strongest lose about half.
const DYE_LIMIT = 1.2;
const BASE_SATURATION = 0.96;

function shadowWeight(lum01, edge) {
  if (edge <= 0) return 0;
  const w = 1 - lum01 / edge;
  return w < 0 ? 0 : w > 1 ? 1 : w;
}

function highlightWeight(lum01, edge) {
  if (edge >= 1) return 0;
  const w = (lum01 - edge) / (1 - edge);
  return w < 0 ? 0 : w > 1 ? 1 : w;
}

export function applyColorPass(imageData, { profile, strength, ageAmount, dyeShiftStrength = 0, levels, saturation = 0 }) {
  const { data } = imageData;
  const { lutR, lutG, lutB, hues } = compileProfile(profile);
  const levelsLUT = levels ? buildLevelsLUT(levels) : null;
  const strengthF = strength / 100;
  // Black and white looks ignore it: their lens filters depend on the colors.
  const colorAmount = profile.monochrome ? 1 : 1 + saturation / 100;
  const ageF = ageAmount / 100;
  const satBase = profile.satBase;
  const monochrome = profile.monochrome;
  const [mixR, mixG, mixB] = profile.mix || [0.299, 0.587, 0.114];
  const split = profile.splitTone;

  for (let i = 0; i < data.length; i += 4) {
    let r0 = data[i];
    let g0 = data[i + 1];
    let b0 = data[i + 2];

    const spread = (Math.max(r0, g0, b0) - Math.min(r0, g0, b0)) / 255;
    const keep = colorAmount / (1 + DYE_LIMIT * spread * spread);
    const luma = 0.299 * r0 + 0.587 * g0 + 0.114 * b0;
    let r = lutR[clampByte(luma + (r0 - luma) * keep)];
    let g = lutG[clampByte(luma + (g0 - luma) * keep)];
    let b = lutB[clampByte(luma + (b0 - luma) * keep)];

    if (monochrome) {
      const lum = mixR * r + mixG * g + mixB * b;
      r = g = b = lum;
    }

    if (split) {
      const lum01 = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const sw = shadowWeight(lum01, split.shadowEdge);
      const hw = highlightWeight(lum01, split.highlightEdge);
      r += split.shadowTint[0] * sw + split.highlightTint[0] * hw;
      g += split.shadowTint[1] * sw + split.highlightTint[1] * hw;
      b += split.shadowTint[2] * sw + split.highlightTint[2] * hw;
    }

    if (hues) {
      [r, g, b] = applySmoothHues(clampByte(r), clampByte(g), clampByte(b), satBase * BASE_SATURATION, hues);
    } else if (!monochrome) {
      [r, g, b] = applySaturation(clampByte(r), clampByte(g), clampByte(b), satBase * BASE_SATURATION);
    }

    if (colorAmount !== 1) {
      // The untouched photo that Strength blends back in gets it too.
      r0 = luma + (r0 - luma) * colorAmount;
      g0 = luma + (g0 - luma) * colorAmount;
      b0 = luma + (b0 - luma) * colorAmount;
    }
    r = r0 + (r - r0) * strengthF;
    g = g0 + (g - g0) * strengthF;
    b = b0 + (b - b0) * strengthF;

    if (ageF > 0) {
      // Baseline: the SAME lift/pulldown formula applied to all three
      // channels identically (genuine uniform fade, not hue-selective),
      // plus a small flat warm nudge (same absolute amount added to every
      // pixel, not proportional to that pixel's own color) modeling
      // paper-base yellowing. This part always applies - every decade's
      // prints lose contrast/saturation and yellow somewhat, regardless of
      // how much dye-specific color-shift also happened (see below).
      const lift = 26 * ageF;
      const pulldown = 10 * ageF;
      r += lift * (1 - r / 255) - pulldown * (r / 255);
      g += lift * (1 - g / 255) - pulldown * (g / 255);
      b += lift * (1 - b / 255) - pulldown * (b / 255);
      r += 5 * ageF;
      b -= 5 * ageF;

      // Layered on top: chromogenic prints lose cyan dye fastest, so a
      // faded print also drifts red/magenta while green/blue fidelity
      // recedes - content-proportional (stronger wherever that channel is
      // already strong), unlike the content-independent baseline above.
      // How much of this applies is decade-dependent (dyeShiftStrength,
      // 0-1, set by era) - see the ERAS comment in presets.js for why.
      const dye = ageF * dyeShiftStrength;
      if (dye > 0) {
        r += 24 * dye * (1 - r / 255);
        g -= 18 * dye * (g / 255);
        b -= 12 * dye * (b / 255);
      }
    }

    r = clampByte(r);
    g = clampByte(g);
    b = clampByte(b);
    data[i] = levelsLUT ? levelsLUT[r] : r;
    data[i + 1] = levelsLUT ? levelsLUT[g] : g;
    data[i + 2] = levelsLUT ? levelsLUT[b] : b;
  }

  return imageData;
}
