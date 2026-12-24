// Profile data only. Each profile is a *delta model*: documented tone-curve /
// color-cast / saturation behavior approximated from publicly described
// camera film-simulation characteristics (not extracted from any real LUT or
// proprietary camera data, which isn't published). See notes/spec.md and
// skills/film-look/SKILL.md for the reasoning and how to tune/add profiles.
//
// curve: [[input0-255, output0-255], ...] sorted ascending, must start at 0
//        and end at 255. Interpreted as the same curve on R, G and B.
// splitTone: optional { shadowTint:[r,g,b], shadowEdge, highlightTint:[r,g,b], highlightEdge }
//   shadowEdge/highlightEdge are 0-1 luminance thresholds for the tint falloff.
// satBase: uniform saturation multiplier applied after the curve.
// hueAdjust: optional [{ start, end, mult }] hue-range (degrees, 0-360, may
//   wrap e.g. start:340,end:20) saturation multipliers layered on satBase.
// monochrome: if true, pixel is converted to luminance before anything else.

export const PROFILES = [
  {
    id: "provina",
    brand: "Silver Film",
    name: "Provina",
    tagline: "Neutral, balanced baseline",
    curve: [[0, 0], [32, 30], [96, 100], [160, 164], [224, 226], [255, 255]],
    satBase: 1.08,
    hueAdjust: [],
    splitTone: null,
    monochrome: false
  },
  {
    id: "classic-chroma",
    brand: "Silver Film",
    name: "Classic Chroma",
    tagline: "Muted, deep-shadow documentary look",
    curve: [[0, 0], [32, 22], [96, 84], [160, 150], [208, 196], [255, 246]],
    satBase: 0.92,
    hueAdjust: [
      { start: 20, end: 70, mult: 0.72 },
      { start: 0, end: 20, mult: 0.85 },
      { start: 330, end: 360, mult: 0.85 },
      { start: 80, end: 170, mult: 0.85 },
      { start: 180, end: 260, mult: 0.97 }
    ],
    splitTone: {
      shadowTint: [-6, 3, 6],
      shadowEdge: 0.4,
      highlightTint: [-5, 0, -4],
      highlightEdge: 0.6
    },
    monochrome: false
  },
  {
    id: "positive-stock",
    brand: "Ficoh",
    name: "Positive Stock",
    tagline: "Punchy, saturated slide-film look",
    curve: [[0, 0], [24, 8], [96, 78], [160, 184], [224, 238], [255, 255]],
    satBase: 1.25,
    hueAdjust: [
      { start: 340, end: 20, mult: 1.15 },
      { start: 90, end: 260, mult: 1.08 }
    ],
    splitTone: {
      shadowTint: [-4, -2, 8],
      shadowEdge: 0.35,
      highlightTint: [0, 0, 0],
      highlightEdge: 0.65
    },
    monochrome: false
  },
  {
    id: "hard-mono",
    brand: "Ficoh",
    name: "Hard Mono",
    tagline: "Contrasty black & white, crushed blacks",
    curve: [[0, 0], [32, 14], [96, 78], [160, 182], [224, 232], [255, 255]],
    satBase: 0,
    hueAdjust: [],
    splitTone: null,
    monochrome: true
  }
];

export function getProfile(id) {
  return PROFILES.find((p) => p.id === id) || PROFILES[0];
}

// Eras are a shortcut: picking one sets all six effect sliders at once to a
// combination evocative of that decade's typical camera/film character. They
// layer on top of whichever Silver Film / Ficoh profile is already chosen -
// orthogonal axis, not a replacement for it. Manually touching any slider
// afterward deselects the era (app.js `clearEraSelection`) since the combo
// no longer matches a preset exactly.
//
// grainStyle: "film" (default) is the organic, luminance-weighted monochrome
// grain used by the three film decades. "digital" is used by the 2000s era
// to evoke early CCD-sensor noise instead: independent per-channel noise
// (CCD/CMOS sensor noise reads as faintly colored, unlike organic film grain)
// that doesn't peak in the midtones the way film grain does. See
// pixelPass.js for where this branches.
export const ERAS = [
  {
    id: "era-70s",
    name: "'70s",
    tagline: "Faded film stock, heavy grain, warm vignette",
    grainStyle: "film",
    sliders: { strength: 85, grain: 55, glow: 35, chromaticAberration: 10, lightLeaks: 30, age: 55 }
  },
  {
    id: "era-80s",
    name: "'80s",
    tagline: "Punchy consumer film stock",
    grainStyle: "film",
    sliders: { strength: 80, grain: 40, glow: 20, chromaticAberration: 8, lightLeaks: 15, age: 30 }
  },
  {
    id: "era-90s",
    name: "'90s",
    tagline: "Point-and-shoot film stock, soft flash",
    grainStyle: "film",
    sliders: { strength: 75, grain: 35, glow: 25, chromaticAberration: 12, lightLeaks: 10, age: 20 }
  },
  {
    id: "era-2000s",
    name: "2000s",
    tagline: "Early digicam, CCD sensor noise",
    grainStyle: "digital",
    sliders: { strength: 70, grain: 25, glow: 10, chromaticAberration: 20, lightLeaks: 0, age: 10 }
  }
];

export function getEra(id) {
  return ERAS.find((e) => e.id === id) || null;
}
