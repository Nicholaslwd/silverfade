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
