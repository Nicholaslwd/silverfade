// Single per-pixel pass: everything that is a pure function of a pixel's own
// value (no neighboring pixels, no position) lives here for performance - one
// getImageData/putImageData round trip instead of several.
//
// Order per pixel:
//   1. de-punch normalize  - iPhone JPEGs arrive already contrast/saturation
//      boosted (Apple's own rendering). A fixed, mild pull-toward-neutral
//      models "undo some of that punch" before grading, matching how LUTs
//      are normally applied to flat/log input rather than already-graded
//      input. See notes/spec.md "Color pipeline model".
//   2. tone curve (per profile)
//   3. split tone (shadow/highlight color cast, per profile)
//   4. saturation (uniform + hue-selective, per profile)
//   5. strength blend back toward the untouched original
//   6. age fade: uniform baseline (paper yellowing + contrast/saturation
//      loss) always applied, plus a decade-scaled cyan-fades-first
//      red-up/green-blue-down asymmetry on top - see ERAS in presets.js
//   7. grain (luminance-weighted monochrome noise)

import { compileProfile, applySaturationByHue, clampByte } from "./colorMath.js";

const NORMALIZE_PULL = 0.06; // fixed, mild - see rationale above
const NORMALIZE_SAT = 0.94;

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

export function applyColorPass(imageData, { profile, strength, grainAmount, grainStyle, ageAmount, dyeShiftStrength = 0 }) {
  const { data } = imageData;
  const { lut, hueLUT } = compileProfile(profile);
  const strengthF = strength / 100;
  const grainF = grainAmount / 100;
  const ageF = ageAmount / 100;
  const satBase = profile.satBase;
  const monochrome = profile.monochrome;
  const split = profile.splitTone;

  for (let i = 0; i < data.length; i += 4) {
    const r0 = data[i];
    const g0 = data[i + 1];
    const b0 = data[i + 2];

    let r = r0 + (128 - r0) * NORMALIZE_PULL;
    let g = g0 + (128 - g0) * NORMALIZE_PULL;
    let b = b0 + (128 - b0) * NORMALIZE_PULL;

    r = lut[clampByte(r)];
    g = lut[clampByte(g)];
    b = lut[clampByte(b)];

    if (monochrome) {
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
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

    if (!monochrome) {
      [r, g, b] = applySaturationByHue(
        clampByte(r),
        clampByte(g),
        clampByte(b),
        satBase * NORMALIZE_SAT,
        hueLUT
      );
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

    if (grainF > 0) {
      if (grainStyle === "digital") {
        // CCD/early-digicam noise: independent per-channel, roughly uniform
        // across tones (slightly stronger in shadows), unlike organic grain.
        const lum01 = (r + g + b) / (3 * 255);
        const weight = 1 - lum01 * 0.5;
        r += (Math.random() - 0.5) * 2 * 30 * grainF * weight;
        g += (Math.random() - 0.5) * 2 * 30 * grainF * weight;
        b += (Math.random() - 0.5) * 2 * 30 * grainF * weight;
      } else {
        const lum01 = (r + g + b) / (3 * 255);
        const weight = 4 * lum01 * (1 - lum01);
        const noise = (Math.random() - 0.5) * 2 * 34 * grainF * weight;
        r += noise;
        g += noise;
        b += noise;
      }
    }

    data[i] = clampByte(r);
    data[i + 1] = clampByte(g);
    data[i + 2] = clampByte(b);
  }

  return imageData;
}
