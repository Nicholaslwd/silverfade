// Generic color-math helpers + profile compilation (tone curve / hue-sat LUTs).
// No knowledge of specific profiles lives here.

export function buildToneLUT(points) {
  const lut = new Uint8ClampedArray(256);
  for (let i = 0; i < 256; i++) {
    let p0 = points[0];
    let p1 = points[points.length - 1];
    for (let j = 0; j < points.length - 1; j++) {
      if (i >= points[j][0] && i <= points[j + 1][0]) {
        p0 = points[j];
        p1 = points[j + 1];
        break;
      }
    }
    const span = p1[0] - p0[0];
    const t = span === 0 ? 0 : (i - p0[0]) / span;
    lut[i] = Math.round(p0[1] + t * (p1[1] - p0[1]));
  }
  return lut;
}

// Levels: dark -> black, high -> white, and the mid position -> middle grey.
// Returns null at the defaults so the pixel pass can skip it.
export function buildLevelsLUT({ dark, mid, high }) {
  if (dark === 0 && mid === 0.5 && high === 100) return null;
  const lut = new Uint8ClampedArray(256);
  const power = Math.log(0.5) / Math.log(mid);
  for (let i = 0; i < 256; i++) {
    const t = ((i / 255) * 100 - dark) / (high - dark);
    lut[i] = Math.round(255 * Math.min(1, Math.max(0, t)) ** power);
  }
  return lut;
}

function inHueRange(h, start, end) {
  if (start <= end) return h >= start && h <= end;
  return h >= start || h <= end; // wraps through 0/360
}

export function buildHueSatLUT(adjustments) {
  const lut = new Float32Array(360);
  for (let h = 0; h < 360; h++) {
    let mult = 1;
    for (const a of adjustments) {
      if (inHueRange(h, a.start, a.end)) mult *= a.mult;
    }
    lut[h] = mult;
  }
  return lut;
}

// points: [[degrees, saturationMultiplier, shiftDegrees], ...], wrapping at 360.
function buildSmoothHueLUT(points) {
  const sat = new Float32Array(360);
  const shift = new Float32Array(360);
  for (let h = 0; h < 360; h++) {
    const after = points.findIndex((p) => p[0] > h);
    const next = points[after === -1 ? 0 : after];
    const prev = points[(after <= 0 ? points.length : after) - 1];
    const span = (next[0] - prev[0] + 360) % 360 || 360;
    const t = ((h - prev[0] + 360) % 360) / span;
    const eased = t * t * (3 - 2 * t);
    sat[h] = prev[1] + (next[1] - prev[1]) * eased;
    shift[h] = prev[2] + (next[2] - prev[2]) * eased;
  }
  return { sat, shift };
}

export function applySmoothHues(r, g, b, satBase, hues) {
  const [h, s, l] = rgbToHsl(r, g, b);
  const i = Math.round(h) % 360;
  return hslToRgb((h + hues.shift[i] + 360) % 360, Math.min(1, s * satBase * hues.sat[i]), l);
}

export function compileProfile(profile) {
  if (profile._compiled) return profile._compiled;
  const channels = profile.channelCurves;
  const lut = buildToneLUT(profile.curve);
  profile._compiled = {
    lutR: channels ? buildToneLUT(channels.r) : lut,
    lutG: channels ? buildToneLUT(channels.g) : lut,
    lutB: channels ? buildToneLUT(channels.b) : lut,
    hues: profile.hues ? buildSmoothHueLUT(profile.hues) : null,
    hueLUT: buildHueSatLUT(profile.hueAdjust || [])
  };
  return profile._compiled;
}

// r,g,b in 0-255 -> [h(0-360), s(0-1), l(0-1)]
export function rgbToHsl(r, g, b) {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const delta = max - min;
  if (delta === 0) return [0, 0, l];
  const s = delta / (1 - Math.abs(2 * l - 1));
  let h;
  switch (max) {
    case r:
      h = ((g - b) / delta) % 6;
      break;
    case g:
      h = (b - r) / delta + 2;
      break;
    default:
      h = (r - g) / delta + 4;
  }
  h *= 60;
  if (h < 0) h += 360;
  return [h, s, l];
}

// h(0-360), s(0-1), l(0-1) -> [r,g,b] in 0-255
export function hslToRgb(h, s, l) {
  if (s === 0) {
    const v = l * 255;
    return [v, v, v];
  }
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0;
  let g = 0;
  let b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [(r + m) * 255, (g + m) * 255, (b + m) * 255];
}

// Fast hue-selective saturation scale, used in the hot per-pixel loop instead
// of a full rgbToHsl -> hslToRgb round trip. Scaling HSL saturation by a
// factor m at fixed lightness is equivalent to scaling each channel's
// distance from L=(max+min)/2 by m - so this skips the 0-1 normalization and
// the hslToRgb branch chain entirely, while still needing `hue` to look up
// the profile's hueLUT multiplier.
export function applySaturationByHue(r, g, b, satBase, hueLUT) {
  const max = r > g ? (r > b ? r : b) : g > b ? g : b;
  const min = r < g ? (r < b ? r : b) : g < b ? g : b;
  if (max === min) return [r, g, b];
  const delta = max - min;
  let hue;
  if (max === r) hue = ((g - b) / delta) % 6;
  else if (max === g) hue = (b - r) / delta + 2;
  else hue = (r - g) / delta + 4;
  hue *= 60;
  if (hue < 0) hue += 360;
  const mult = satBase * hueLUT[Math.round(hue) % 360];
  const l = (max + min) / 2;
  return [l + (r - l) * mult, l + (g - l) * mult, l + (b - l) * mult];
}

export function clampByte(v) {
  return v < 0 ? 0 : v > 255 ? 255 : Math.round(v);
}

export function clampInt(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

// Deterministic small PRNG (mulberry32) so spatial textures (dust, scratches)
// stay stable across re-renders of the same image instead of flickering.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
