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
// monochrome: if true, the pixel becomes grey after the curve, before splitTone,
//   so splitTone can tone it (sepia, selenium).
// Optional, used by the newer profiles:
// hues: [[degrees, saturationMultiplier, hueShiftDegrees], ...] sorted by degrees
//   and blended smoothly between points. Prefer this over hueAdjust, whose hard
//   range edges can show as visible steps in smooth gradients.
// channelCurves: { r, g, b } replaces `curve` with one curve per channel.
// mix: [r, g, b] grey weights for monochrome, to imitate colored lens filters.

export const PROFILES = [
  {
    id: "provenance",
    brand: "Silver Film",
    name: "Provenance",
    tagline: "Neutral, balanced baseline",
    curve: [[0, 0], [32, 30], [96, 100], [160, 164], [224, 226], [255, 255]],
    satBase: 1.08,
    hueAdjust: [],
    splitTone: null,
    monochrome: false
  },
  {
    id: "newsstand-chrome",
    brand: "Silver Film",
    name: "Newsstand Chrome",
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
    id: "rainforest",
    brand: "Silver Film",
    name: "Rainforest",
    tagline: "Vivid colour for landscapes",
    curve: [[0, 0], [32, 20], [96, 88], [160, 174], [224, 238], [255, 255]],
    satBase: 1.38,
    hues: [[30, 0.95, 0], [120, 1.1, 0], [220, 1.1, 4]],
    splitTone: { shadowTint: [0, -2, 3], shadowEdge: 0.35, highlightTint: [0, 0, 0], highlightEdge: 0.65 }
  },
  {
    id: "chiffon",
    brand: "Silver Film",
    name: "Chiffon",
    tagline: "Gentle contrast, soft skin",
    curve: [[0, 2], [32, 36], [96, 102], [160, 166], [224, 224], [255, 250]],
    satBase: 1.06,
    hues: [[25, 0.9, 3], [120, 1.05, 0], [220, 1.15, 0]]
  },
  {
    id: "true-north",
    brand: "Silver Film",
    name: "True North",
    tagline: "Faithful colour, firm tones",
    curve: [[0, 0], [32, 23], [96, 92], [160, 168], [224, 234], [255, 255]],
    satBase: 1.0
  },
  {
    id: "studio-key",
    brand: "Silver Film",
    name: "Studio Key",
    tagline: "Portrait with a little snap",
    curve: [[0, 0], [32, 26], [96, 94], [160, 164], [224, 226], [255, 250]],
    satBase: 0.92,
    hues: [[15, 0.88, 0], [90, 1, 0], [330, 0.95, 0]]
  },
  {
    id: "studio-fill",
    brand: "Silver Film",
    name: "Studio Fill",
    tagline: "Portrait, soft and open",
    curve: [[0, 6], [32, 40], [96, 102], [160, 160], [224, 216], [255, 244]],
    satBase: 0.88,
    hues: [[15, 0.86, 0], [90, 1, 0], [330, 0.95, 0]]
  },
  {
    id: "drugstore-roll",
    brand: "Silver Film",
    name: "Drugstore Roll",
    tagline: "Cyan shadows, snapshot punch",
    curve: [[0, 0], [32, 20], [96, 86], [160, 168], [224, 234], [255, 252]],
    satBase: 0.96,
    hues: [[0, 1.08, -4], [60, 0.85, 0], [120, 0.8, 14], [200, 0.9, -8], [300, 0.9, 0]],
    splitTone: { shadowTint: [-7, 4, 4], shadowEdge: 0.5, highlightTint: [5, -2, 3], highlightEdge: 0.55 }
  },
  {
    id: "amber-album",
    brand: "Silver Film",
    name: "Amber Album",
    tagline: "Amber light, rich shadows",
    curve: [[0, 6], [32, 36], [96, 100], [160, 166], [224, 224], [255, 246]],
    satBase: 1.02,
    hues: [[0, 1.1, 0], [40, 1.12, 0], [120, 0.85, -8], [210, 0.82, -8]],
    splitTone: { shadowTint: [5, 1, -3], shadowEdge: 0.5, highlightTint: [10, 3, -16], highlightEdge: 0.4 }
  },
  {
    id: "matinee",
    brand: "Silver Film",
    name: "Matinee",
    tagline: "Flat, quiet movie colour",
    curve: [[0, 10], [32, 42], [96, 98], [160, 150], [224, 204], [255, 234]],
    satBase: 0.72,
    hues: [[120, 0.95, 0], [220, 0.95, -6]]
  },
  {
    id: "gunmetal",
    brand: "Silver Film",
    name: "Gunmetal",
    tagline: "Gritty, nearly drained",
    curve: [[0, 0], [32, 16], [96, 82], [160, 170], [224, 238], [255, 255]],
    satBase: 0.38,
    splitTone: { shadowTint: [-2, 0, 3], shadowEdge: 0.45, highlightTint: [0, 0, 0], highlightEdge: 0.6 }
  },
  {
    id: "blossom-season",
    brand: "Silver Film",
    name: "Blossom Season",
    tagline: "Maximum colour, clean blues",
    curve: [[0, 0], [32, 18], [96, 88], [160, 180], [224, 240], [255, 252]],
    satBase: 1.55,
    hues: [[0, 1.05, 0], [215, 1.1, -5], [330, 1.15, 0]]
  },
  {
    id: "silver-thread",
    brand: "Silver Film",
    name: "Silver Thread",
    tagline: "Fine, crisp black & white",
    curve: [[0, 0], [32, 25], [96, 91], [160, 167], [224, 232], [255, 255]],
    monochrome: true,
    mix: [0.31, 0.59, 0.1]
  },
  {
    id: "silver-thread-yellow",
    brand: "Silver Film",
    name: "Silver Thread Yellow",
    tagline: "Yellow filter: darker sky",
    curve: [[0, 0], [32, 23], [96, 89], [160, 168], [224, 233], [255, 255]],
    monochrome: true,
    mix: [0.42, 0.53, 0.05]
  },
  {
    id: "silver-thread-red",
    brand: "Silver Film",
    name: "Silver Thread Red",
    tagline: "Red filter: dramatic sky",
    curve: [[0, 0], [32, 20], [96, 85], [160, 170], [224, 235], [255, 255]],
    monochrome: true,
    mix: [0.76, 0.2, 0.04]
  },
  {
    id: "silver-thread-green",
    brand: "Silver Film",
    name: "Silver Thread Green",
    tagline: "Green filter: fuller skin",
    curve: [[0, 0], [32, 25], [96, 91], [160, 167], [224, 232], [255, 255]],
    monochrome: true,
    mix: [0.14, 0.76, 0.1]
  },
  {
    id: "plain-grey",
    brand: "Silver Film",
    name: "Plain Grey",
    tagline: "Even, neutral black & white",
    curve: [[0, 2], [32, 31], [96, 96], [160, 161], [224, 223], [255, 252]],
    monochrome: true
  },
  {
    id: "plain-grey-yellow",
    brand: "Silver Film",
    name: "Plain Grey Yellow",
    tagline: "Yellow filter: darker sky",
    curve: [[0, 1], [32, 29], [96, 94], [160, 162], [224, 224], [255, 253]],
    monochrome: true,
    mix: [0.42, 0.53, 0.05]
  },
  {
    id: "plain-grey-red",
    brand: "Silver Film",
    name: "Plain Grey Red",
    tagline: "Red filter: dramatic sky",
    curve: [[0, 0], [32, 26], [96, 91], [160, 165], [224, 227], [255, 254]],
    monochrome: true,
    mix: [0.76, 0.2, 0.04]
  },
  {
    id: "plain-grey-green",
    brand: "Silver Film",
    name: "Plain Grey Green",
    tagline: "Green filter: fuller skin",
    curve: [[0, 2], [32, 31], [96, 96], [160, 161], [224, 223], [255, 252]],
    monochrome: true,
    mix: [0.14, 0.76, 0.1]
  },
  {
    id: "tea-stain",
    brand: "Silver Film",
    name: "Tea Stain",
    tagline: "Warm brown print",
    curve: [[0, 2], [32, 31], [96, 96], [160, 161], [224, 223], [255, 252]],
    monochrome: true,
    splitTone: { shadowTint: [16, 4, -10], shadowEdge: 1, highlightTint: [8, -2, -28], highlightEdge: 0 }
  },
  {
    id: "pocket-daily",
    brand: "Ficoh",
    name: "Pocket Daily",
    tagline: "Clean everyday colour",
    curve: [[0, 0], [32, 28], [96, 95], [160, 164], [224, 228], [255, 255]],
    satBase: 1.04,
    hues: [[120, 1, 0], [220, 1.06, -3]],
    splitTone: { shadowTint: [-2, 0, 2], shadowEdge: 0.4, highlightTint: [0, 0, 0], highlightEdge: 0.6 }
  },
  {
    id: "neon-kiosk",
    brand: "Ficoh",
    name: "Neon Kiosk",
    tagline: "Bright, sharp, saturated",
    curve: [[0, 0], [32, 22], [96, 90], [160, 174], [224, 236], [255, 255]],
    satBase: 1.32
  },
  {
    id: "positivo",
    brand: "Ficoh",
    name: "Positivo",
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
    id: "negativo",
    brand: "Ficoh",
    name: "Negativo",
    tagline: "Muted print, faded reds",
    curve: [[0, 12], [32, 42], [96, 104], [160, 162], [224, 218], [255, 242]],
    satBase: 0.84,
    hues: [[0, 0.85, 8], [120, 0.9, 14], [220, 0.82, 0]],
    splitTone: { shadowTint: [0, 1, 2], shadowEdge: 0.4, highlightTint: [7, 3, -8], highlightEdge: 0.5 }
  },
  {
    id: "tin-roof",
    brand: "Ficoh",
    name: "Tin Roof",
    tagline: "Hard light, little colour",
    curve: [[0, 0], [32, 18], [96, 86], [160, 174], [224, 242], [255, 255]],
    satBase: 0.5,
    splitTone: { shadowTint: [2, 1, -1], shadowEdge: 0.4, highlightTint: [2, 3, -5], highlightEdge: 0.5 }
  },
  {
    id: "attic-box",
    brand: "Ficoh",
    name: "Attic Box",
    tagline: "Faded like an old photo",
    curve: [[0, 22], [32, 50], [96, 104], [160, 156], [224, 206], [255, 230]],
    satBase: 0.72,
    splitTone: { shadowTint: [2, 2, 8], shadowEdge: 0.5, highlightTint: [12, 6, -14], highlightEdge: 0.4 }
  },
  {
    id: "wrong-chemistry",
    brand: "Ficoh",
    name: "Wrong Chemistry",
    tagline: "Odd, cross-processed colour",
    curve: [[0, 0], [32, 24], [96, 100], [160, 180], [224, 240], [255, 255]],
    satBase: 1.15,
    channelCurves: { r: [[0, 0], [32, 14], [96, 84], [160, 182], [224, 244], [255, 255]], g: [[0, 0], [32, 24], [96, 100], [160, 182], [224, 240], [255, 255]], b: [[0, 30], [64, 72], [128, 124], [192, 172], [255, 218]] }
  },
  {
    id: "every-shadow",
    brand: "Ficoh",
    name: "Every Shadow",
    tagline: "Opened shadows, held sky",
    curve: [[0, 10], [32, 56], [96, 118], [160, 166], [224, 216], [255, 240]],
    satBase: 1.22
  },
  {
    id: "late-show",
    brand: "Ficoh",
    name: "Late Show",
    tagline: "Warm old-movie glow",
    curve: [[0, 8], [32, 36], [96, 96], [160, 162], [224, 220], [255, 244]],
    satBase: 0.92,
    hues: [[0, 1.08, 0], [120, 0.9, 0], [220, 1.08, 0]],
    splitTone: { shadowTint: [2, 1, 0], shadowEdge: 0.4, highlightTint: [12, 8, -16], highlightEdge: 0.35 }
  },
  {
    id: "subway-reel",
    brand: "Ficoh",
    name: "Subway Reel",
    tagline: "Cool green movie cast",
    curve: [[0, 6], [32, 32], [96, 92], [160, 158], [224, 218], [255, 243]],
    satBase: 0.82,
    splitTone: { shadowTint: [-4, 3, 2], shadowEdge: 0.5, highlightTint: [-11, 5, 2], highlightEdge: 0.35 }
  },
  {
    id: "pavement",
    brand: "Ficoh",
    name: "Pavement",
    tagline: "Straight street black & white",
    curve: [[0, 0], [32, 28], [96, 93], [160, 164], [224, 229], [255, 255]],
    monochrome: true
  },
  {
    id: "hard-coal",
    brand: "Ficoh",
    name: "Hard Coal",
    tagline: "Contrasty black & white, crushed blacks",
    curve: [[0, 0], [32, 14], [96, 78], [160, 182], [224, 232], [255, 255]],
    satBase: 0,
    hueAdjust: [],
    splitTone: null,
    monochrome: true
  },
  {
    id: "soft-ash",
    brand: "Ficoh",
    name: "Soft Ash",
    tagline: "Low contrast, open shadows",
    curve: [[0, 20], [32, 48], [96, 106], [160, 158], [224, 212], [255, 238]],
    monochrome: true
  },
  {
    id: "midnight-ink",
    brand: "Ficoh",
    name: "Midnight Ink",
    tagline: "Extreme black & white",
    curve: [[0, 0], [40, 4], [96, 66], [160, 202], [208, 250], [255, 255]],
    monochrome: true
  },
  {
    id: "concrete",
    brand: "Ficoh",
    name: "Concrete",
    tagline: "Firm, clean, punchy",
    curve: [[0, 0], [32, 20], [96, 86], [160, 173], [224, 236], [255, 255]],
    monochrome: true
  },
  {
    id: "gravel",
    brand: "Ficoh",
    name: "Gravel",
    tagline: "Moody, with held detail",
    curve: [[0, 14], [32, 38], [96, 88], [160, 166], [224, 220], [255, 240]],
    monochrome: true
  },
  {
    id: "house-blend",
    brand: "Rangefinder",
    name: "House Blend",
    tagline: "Balanced and versatile",
    curve: [[0, 0], [32, 25], [96, 91], [160, 165], [224, 230], [255, 254]],
    satBase: 1.02,
    hues: [[0, 1.08, 0], [120, 0.92, 0], [220, 1, 0]],
    splitTone: { shadowTint: [1, 0, 0], shadowEdge: 0.5, highlightTint: [2, 1, -2], highlightEdge: 0.5 }
  },
  {
    id: "open-window",
    brand: "Rangefinder",
    name: "Open Window",
    tagline: "Natural, understated",
    curve: [[0, 4], [32, 34], [96, 98], [160, 162], [224, 222], [255, 250]],
    satBase: 0.9
  },
  {
    id: "market-day",
    brand: "Rangefinder",
    name: "Market Day",
    tagline: "Lively, dynamic colour",
    curve: [[0, 0], [32, 20], [96, 90], [160, 172], [224, 236], [255, 255]],
    satBase: 1.26,
    hues: [[0, 1.12, 0], [30, 1.05, 0], [120, 0.95, 0]]
  },
  {
    id: "repertory",
    brand: "Rangefinder",
    name: "Repertory",
    tagline: "Warm, washed classic cinema",
    curve: [[0, 10], [32, 26], [96, 88], [160, 170], [224, 234], [255, 248]],
    satBase: 0.84,
    hues: [[0, 1.2, 0], [120, 0.85, 0], [210, 0.85, 0]],
    splitTone: { shadowTint: [4, 1, -3], shadowEdge: 0.5, highlightTint: [8, 4, -10], highlightEdge: 0.5 }
  },
  {
    id: "gallery-white",
    brand: "Rangefinder",
    name: "Gallery White",
    tagline: "Bright shadows, rosy tint",
    curve: [[0, 8], [32, 46], [96, 110], [160, 172], [224, 228], [255, 252]],
    satBase: 0.96,
    splitTone: { shadowTint: [5, 0, 1], shadowEdge: 1, highlightTint: [5, -1, 0], highlightEdge: 0 }
  },
  {
    id: "curtain-call",
    brand: "Rangefinder",
    name: "Curtain Call",
    tagline: "Strong colour, magenta tint",
    curve: [[0, 0], [32, 18], [96, 88], [160, 174], [224, 238], [255, 255]],
    satBase: 1.28,
    splitTone: { shadowTint: [4, -3, 5], shadowEdge: 1, highlightTint: [5, -4, 4], highlightEdge: 0 }
  },
  {
    id: "overcast",
    brand: "Rangefinder",
    name: "Overcast",
    tagline: "Muted, elegant, quiet",
    curve: [[0, 2], [32, 28], [96, 92], [160, 158], [224, 216], [255, 244]],
    satBase: 0.72,
    hues: [[0, 1.1, 0], [120, 0.9, 0], [220, 1, 0]],
    splitTone: { shadowTint: [-2, 0, 2], shadowEdge: 0.5, highlightTint: [0, 0, 0], highlightEdge: 0.6 }
  },
  {
    id: "cold-linen",
    brand: "Rangefinder",
    name: "Cold Linen",
    tagline: "Pale with cool blue hues",
    curve: [[0, 4], [32, 28], [96, 94], [160, 168], [224, 232], [255, 252]],
    satBase: 0.5,
    splitTone: { shadowTint: [-5, 0, 8], shadowEdge: 1, highlightTint: [-5, 1, 7], highlightEdge: 0 }
  },
  {
    id: "golden-hour",
    brand: "Rangefinder",
    name: "Golden Hour",
    tagline: "Late-sun warmth",
    curve: [[0, 4], [32, 32], [96, 98], [160, 166], [224, 226], [255, 248]],
    satBase: 1.0,
    splitTone: { shadowTint: [6, 1, -6], shadowEdge: 1, highlightTint: [14, 5, -22], highlightEdge: 0 }
  },
  {
    id: "harbour",
    brand: "Rangefinder",
    name: "Harbour",
    tagline: "Blue-green city mood",
    curve: [[0, 2], [32, 26], [96, 90], [160, 162], [224, 226], [255, 250]],
    satBase: 0.88,
    hues: [[20, 1.1, 0], [120, 0.85, 20], [215, 0.95, -18]],
    splitTone: { shadowTint: [-10, 4, 7], shadowEdge: 0.7, highlightTint: [7, 1, -5], highlightEdge: 0.5 }
  },
  {
    id: "first-reel",
    brand: "Rangefinder",
    name: "First Reel",
    tagline: "Soft, warm, analogue",
    curve: [[0, 12], [32, 40], [96, 98], [160, 156], [224, 210], [255, 238]],
    satBase: 0.88,
    splitTone: { shadowTint: [3, 0, -2], shadowEdge: 0.5, highlightTint: [8, 3, -8], highlightEdge: 0.3 }
  },
  {
    id: "clean-slate",
    brand: "Rangefinder",
    name: "Clean Slate",
    tagline: "Light, neutral cinema base",
    curve: [[0, 8], [32, 38], [96, 99], [160, 158], [224, 214], [255, 242]],
    satBase: 0.94
  },
  {
    id: "saffron-road",
    brand: "Rangefinder",
    name: "Saffron Road",
    tagline: "Rich travel colour",
    curve: [[0, 0], [32, 21], [96, 88], [160, 167], [224, 232], [255, 252]],
    satBase: 1.2,
    hues: [[0, 1.15, 0], [30, 1.1, 0], [120, 0.95, 0], [220, 1.15, 0]],
    splitTone: { shadowTint: [2, 0, 0], shadowEdge: 0.4, highlightTint: [7, 2, -8], highlightEdge: 0.4 }
  },
  {
    id: "morning-paper",
    brand: "Rangefinder",
    name: "Morning Paper",
    tagline: "Natural black & white",
    curve: [[0, 3], [32, 32], [96, 97], [160, 164], [224, 225], [255, 251]],
    monochrome: true,
    mix: [0.34, 0.56, 0.1]
  },
  {
    id: "front-page",
    brand: "Rangefinder",
    name: "Front Page",
    tagline: "Bright, hard, dramatic",
    curve: [[0, 0], [32, 10], [96, 78], [160, 186], [224, 244], [255, 255]],
    monochrome: true,
    mix: [0.34, 0.56, 0.1]
  },
  {
    id: "sterling",
    brand: "Rangefinder",
    name: "Sterling",
    tagline: "Bright, silvery greys",
    curve: [[0, 4], [32, 32], [96, 102], [160, 176], [224, 234], [255, 252]],
    monochrome: true,
    mix: [0.34, 0.56, 0.1]
  },
  {
    id: "blueprint",
    brand: "Rangefinder",
    name: "Blueprint",
    tagline: "Blue-toned black & white",
    curve: [[0, 3], [32, 30], [96, 95], [160, 164], [224, 226], [255, 252]],
    monochrome: true,
    mix: [0.34, 0.56, 0.1],
    splitTone: { shadowTint: [-10, 0, 16], shadowEdge: 1, highlightTint: [-12, -1, 9], highlightEdge: 0 }
  },
  {
    id: "aubergine",
    brand: "Rangefinder",
    name: "Aubergine",
    tagline: "Plum-toned black & white",
    curve: [[0, 0], [32, 24], [96, 91], [160, 166], [224, 230], [255, 254]],
    monochrome: true,
    mix: [0.34, 0.56, 0.1],
    splitTone: { shadowTint: [10, -3, 7], shadowEdge: 1, highlightTint: [1, -1, 1], highlightEdge: 0 }
  },
  {
    id: "old-letter",
    brand: "Rangefinder",
    name: "Old Letter",
    tagline: "Light sepia black & white",
    curve: [[0, 5], [32, 33], [96, 97], [160, 164], [224, 225], [255, 250]],
    monochrome: true,
    mix: [0.34, 0.56, 0.1],
    splitTone: { shadowTint: [10, 3, -7], shadowEdge: 1, highlightTint: [6, 0, -18], highlightEdge: 0 }
  },
  {
    id: "backstage",
    brand: "Rangefinder",
    name: "Backstage",
    tagline: "Soft contrast, warm whites",
    curve: [[0, 8], [32, 31], [96, 92], [160, 166], [224, 226], [255, 246]],
    monochrome: true,
    mix: [0.34, 0.56, 0.1],
    splitTone: { shadowTint: [0, 0, 0], shadowEdge: 0.4, highlightTint: [5, 1, -9], highlightEdge: 0.3 }
  }
];

export function getProfile(id) {
  return PROFILES.find((p) => p.id === id) || PROFILES[0];
}

// Eras model how a PHYSICAL PRINT from that decade would have chemically
// aged by now - not "what camera/film stock was popular then" (that's what
// Profile is for; Era and Profile are independent axes, and Era's fade is
// applied after Profile's own color grading, same as the rest of "age").
//
// The real chemistry (verified against film-preservation sources - see
// notes/spec.md "Era: physical dye-fade model" for citations, and against
// real reference prints from the 80s/2000s): chromogenic color prints
// are three dye layers (cyan, magenta, yellow). Cyan is the least stable
// and fades fastest, so old prints characteristically drift red/magenta
// while blue/green fidelity recedes - a CONTENT-PROPORTIONAL asymmetry
// (stronger wherever that channel is already strong), layered on top of a
// separate, content-INDEPENDENT baseline fade (contrast/saturation loss +
// flat paper-yellowing warmth) that happens to every print regardless.
//
// dyeShiftStrength (0-1, read by pixelPass.js's age block) sets how much of
// the asymmetric component applies on top of the always-present baseline:
//   1970s  -> 1.0   Kodak/Fuji consumer papers of this era (e.g. Ektacolor
//                    37 RC/74 RC) had genuinely poor cyan dye stability even
//                    in the dark - this is THE "why do all my 70s photos
//                    look pink/orange" decade, confirmed by Wilhelm Imaging
//                    Research's accelerated-aging data.
//   1980s  -> 0.5   Straddles Kodak's 1982-83 reformulation (Kodacolor HR /
//                    Ektacolor Plus, ~50x better cyan stability in testing),
//                    so the decade as a whole is transitional - noticeably
//                    milder than the 70s, not as extreme. Matches real 80s
//                    reference prints checked against this: warm and
//                    slightly soft/hazy overall, but still-saturated blues/
//                    teals rather than a pink/magenta wash.
//   1990s  -> 0.2   Post-reformulation papers were well-balanced across all
//                    three dyes; what fading exists is mostly the baseline
//                    (contrast/saturation loss + warmth), only a faint
//                    residual cyan-weak-link asymmetry.
//   2000s  -> 0     Negligible - Fuji Crystal Archive/equivalent Kodak
//                    papers (~60yr dark-storage claims) were standard by
//                    now, and consumer printing was increasingly digital.
//                    Matches a real early-2000s reference print checked
//                    against this: mild softness/warmth, no red/magenta
//                    cast. Plenty of 2000s photos were still film+print,
//                    which is what the baseline-only fade above covers.
//
// "Now" (no fade) is the default; the decades are opt-in. Era only sets
// dyeShiftStrength and `age`; the other sliders stay independent of it.
export const ERAS = [
  {
    id: "era-70s",
    name: "'70s",
    tagline: "Strong dye-shift: reds deepen, blues & greens recede",
    dyeShiftStrength: 1.0,
    age: 90
  },
  {
    id: "era-80s",
    name: "'80s",
    tagline: "Moderate dye-shift, warm and a little soft",
    dyeShiftStrength: 0.5,
    age: 70
  },
  {
    id: "era-90s",
    name: "'90s",
    tagline: "Mostly even fade, faint dye-shift",
    dyeShiftStrength: 0.2,
    age: 45
  },
  {
    id: "era-2000s",
    name: "00s",
    tagline: "Barely faded, close to the original print",
    dyeShiftStrength: 0,
    age: 15
  },
  {
    id: "era-now",
    name: "Now",
    tagline: "No fade",
    dyeShiftStrength: 0,
    age: 0
  }
];

export const DEFAULT_ERA_INDEX = ERAS.findIndex((e) => e.id === "era-now");

export function getEra(id) {
  return ERAS.find((e) => e.id === id) || ERAS[DEFAULT_ERA_INDEX];
}
