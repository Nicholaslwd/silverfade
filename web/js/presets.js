// Profile and era data only. Each profile is a hand-tuned set of tone-curve,
// color-cast and saturation values. See notes/spec.md and
// skills/film-look/SKILL.md for how they work and how to tune or add one.
//
// curve: [[input0-255, output0-255], ...] sorted ascending, must start at 0
//        and end at 255. Interpreted as the same curve on R, G and B.
// splitTone: optional { shadowTint:[r,g,b], shadowEdge, highlightTint:[r,g,b], highlightEdge }
//   shadowEdge/highlightEdge are 0-1 luminance thresholds for the tint falloff.
// satBase: uniform saturation multiplier applied after the curve.
// monochrome: if true, the pixel becomes grey after the curve, before splitTone,
//   so splitTone can tone it (sepia, selenium).
// Optional:
// hues: [[degrees, saturationMultiplier, hueShiftDegrees], ...] sorted by degrees
//   and blended smoothly between points. Skin sits around 15-35 degrees: keep its
//   multiplier below 1 in vivid looks, or faces turn orange.
// mix: [r, g, b] grey weights for monochrome, for a colored lens filter effect.

export const PROFILES = [
  {
    id: "provenance",
    brand: "Silver Film",
    name: "Provenance",
    tagline: "Neutral, balanced baseline",
    curve: [[0, 0], [32, 30], [96, 100], [160, 164], [224, 226], [255, 255]],
    satBase: 1.08,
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
    hues: [[10, 0.85, 0], [45, 0.72, 0], [125, 0.85, 0], [220, 0.97, 0], [285, 1, 0], [345, 0.85, 0]],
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
    hues: [[0, 0.95, 0], [14, 0.78, 0], [32, 0.8, 0], [60, 0.98, 0], [120, 1.1, 0], [215, 0.86, 2], [260, 1, 2]],
    splitTone: { shadowTint: [0, 0, 0], shadowEdge: 0.35, highlightTint: [0, 0, 0], highlightEdge: 0.65 }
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
    id: "drugstore-roll",
    brand: "Silver Film",
    name: "Drugstore Roll",
    tagline: "Cyan shadows, snapshot punch",
    curve: [[0, 0], [32, 20], [96, 86], [160, 168], [224, 234], [255, 252]],
    satBase: 0.96,
    hues: [[0, 1.08, -4], [60, 0.85, 0], [120, 0.8, 14], [200, 0.9, -8], [300, 0.9, 0]],
    splitTone: { shadowTint: [-7, 4, 4], shadowEdge: 0.5, highlightTint: [2, 0, 2], highlightEdge: 0.55 }
  },
  {
    id: "amber-album",
    brand: "Silver Film",
    name: "Amber Album",
    tagline: "Amber light, rich shadows",
    curve: [[0, 6], [32, 36], [96, 100], [160, 166], [224, 224], [255, 246]],
    satBase: 1.02,
    hues: [[0, 1.1, 0], [40, 1.12, 0], [120, 0.85, -8], [210, 0.82, -8]],
    splitTone: { shadowTint: [5, 1, -3], shadowEdge: 0.5, highlightTint: [12, 2, -13], highlightEdge: 0.4 }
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
    id: "silver-thread",
    brand: "Silver Film",
    name: "Silver Thread",
    tagline: "Fine, crisp black & white",
    curve: [[0, 0], [32, 25], [96, 91], [160, 167], [224, 232], [255, 255]],
    monochrome: true,
    mix: [0.31, 0.59, 0.1]
  },
  {
    id: "positivo",
    brand: "Pocket",
    name: "Positivo",
    tagline: "Punchy, saturated slide-film look",
    curve: [[0, 0], [24, 8], [96, 78], [160, 184], [224, 238], [255, 255]],
    satBase: 1.25,
    hues: [[0, 1, 0], [14, 0.84, 0], [32, 0.86, 0], [60, 1, 0], [120, 1.08, 0], [215, 0.86, 0], [260, 1, 0]],
    splitTone: {
      shadowTint: [-2, 0, 3],
      shadowEdge: 0.35,
      highlightTint: [0, 0, 0],
      highlightEdge: 0.65
    },
    monochrome: false
  },
  {
    id: "negativo",
    brand: "Pocket",
    name: "Negativo",
    tagline: "Muted print, faded reds",
    curve: [[0, 12], [32, 42], [96, 104], [160, 162], [224, 218], [255, 242]],
    satBase: 0.84,
    hues: [[0, 0.85, 8], [120, 0.9, 14], [220, 0.82, 0]],
    splitTone: { shadowTint: [0, 1, 2], shadowEdge: 0.4, highlightTint: [7, 3, -8], highlightEdge: 0.5 }
  },
  {
    id: "red-bw",
    brand: "Pocket",
    name: "Red B&W",
    tagline: "Dramatic dark skies, light skin",
    curve: [[0, 0], [32, 14], [96, 78], [160, 182], [224, 232], [255, 255]],
    monochrome: true,
    mix: [0.8, 0.18, 0.02]
  },
  {
    id: "blue-bw",
    brand: "Pocket",
    name: "Blue B&W",
    tagline: "Pale, hazy skies, deep reds and skin",
    curve: [[0, 0], [32, 14], [96, 78], [160, 182], [224, 232], [255, 255]],
    monochrome: true,
    mix: [0.08, 0.22, 0.7]
  },
  {
    id: "green-bw",
    brand: "Pocket",
    name: "Green B&W",
    tagline: "Light foliage, fuller skin",
    curve: [[0, 0], [32, 14], [96, 78], [160, 182], [224, 232], [255, 255]],
    monochrome: true,
    mix: [0.14, 0.76, 0.1]
  },
  {
    id: "yellow-bw",
    brand: "Pocket",
    name: "Yellow B&W",
    tagline: "Gently darker skies, natural",
    curve: [[0, 0], [32, 14], [96, 78], [160, 182], [224, 232], [255, 255]],
    monochrome: true,
    mix: [0.42, 0.53, 0.05]
  },
  {
    id: "orange-bw",
    brand: "Pocket",
    name: "Orange B&W",
    tagline: "Darker skies, smooth skin",
    curve: [[0, 0], [32, 14], [96, 78], [160, 182], [224, 232], [255, 255]],
    monochrome: true,
    mix: [0.62, 0.33, 0.05]
  },
  {
    id: "vermilion-sky",
    brand: "Pocket",
    name: "Vermilion Sky",
    tagline: "Deep painterly reds, pale pastel blues",
    curve: [[0, 0], [24, 10], [96, 80], [160, 182], [224, 238], [255, 255]],
    satBase: 1.15,
    hues: [
      [0, 1.35, 0],
      [20, 0.75, 4],
      [45, 0.85, 0],
      [120, 1.0, 0],
      [200, 0.78, -6],
      [225, 0.55, -8],
      [260, 0.65, 0],
      [340, 1.1, 0]
    ],
    splitTone: {
      shadowTint: [8, -2, -4],
      shadowEdge: 0.45,
      highlightTint: [-3, 1, 10],
      highlightEdge: 0.55
    },
    monochrome: false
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
    id: "repertory",
    brand: "Rangefinder",
    name: "Repertory",
    tagline: "Warm, washed classic cinema",
    curve: [[0, 10], [32, 26], [96, 88], [160, 170], [224, 234], [255, 248]],
    satBase: 0.84,
    hues: [[0, 1.2, 0], [120, 0.85, 0], [210, 0.85, 0]],
    splitTone: { shadowTint: [4, 1, -3], shadowEdge: 0.5, highlightTint: [9, 2, -7], highlightEdge: 0.5 }
  },
  {
    id: "gallery-white",
    brand: "Rangefinder",
    name: "Gallery White",
    tagline: "Bright shadows, rosy tint",
    curve: [[0, 8], [32, 46], [96, 110], [160, 172], [224, 228], [255, 252]],
    satBase: 0.96,
    splitTone: { shadowTint: [5, 1, -1], shadowEdge: 1, highlightTint: [4, 1, 0], highlightEdge: 0 }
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
    id: "golden-hour",
    brand: "Rangefinder",
    name: "Golden Hour",
    tagline: "Late-sun warmth",
    curve: [[0, 4], [32, 32], [96, 98], [160, 166], [224, 226], [255, 248]],
    satBase: 1.0,
    splitTone: { shadowTint: [6, 1, -6], shadowEdge: 1, highlightTint: [17, 3, -18], highlightEdge: 0 }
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
    id: "saffron-road",
    brand: "Rangefinder",
    name: "Saffron Road",
    tagline: "Rich travel colour",
    curve: [[0, 0], [32, 21], [96, 88], [160, 167], [224, 232], [255, 252]],
    satBase: 1.2,
    hues: [[0, 1.05, 0], [14, 0.88, 0], [32, 0.94, 0], [60, 1.05, 0], [120, 0.95, 0], [215, 0.95, 0], [260, 1.05, 0]],
    splitTone: { shadowTint: [1, 1, -2], shadowEdge: 0.4, highlightTint: [8, 1, -5], highlightEdge: 0.4 }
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
//   1970s  -> 1.0   Consumer color papers of this era had genuinely poor cyan dye stability even
//                    in the dark - this is THE "why do all my 70s photos
//                    look pink/orange" decade.
//   1980s  -> 0.5   Straddles the move to papers with much more stable cyan dye,
//                    so the decade as a whole is transitional - noticeably
//                    milder than the 70s, not as extreme. Matches real 80s
//                    reference prints checked against this: warm and
//                    slightly soft/hazy overall, but still-saturated blues/
//                    teals rather than a pink/magenta wash.
//   1990s  -> 0.2   Post-reformulation papers were well-balanced across all
//                    three dyes; what fading exists is mostly the baseline
//                    (contrast/saturation loss + warmth), only a faint
//                    residual cyan-weak-link asymmetry.
//   2000s  -> 0     Negligible - long-life color papers were standard by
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
