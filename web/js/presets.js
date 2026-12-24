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

// Eras model how a PHYSICAL PRINT from that decade would have chemically
// aged by now - not "what camera/film stock was popular then" (that's what
// Profile is for; Era and Profile are independent axes, and Era's fade is
// applied after Profile's own color grading, same as the rest of "age").
//
// The real chemistry (verified against film-preservation sources - see
// notes/spec.md "Era: physical dye-fade model" for citations, and against
// real reference photos from the 70s/80s/2000s): chromogenic color prints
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
//                    cast. Its "different kind of color" instead comes from
//                    grainStyle: "digital" (CCD-era sensor noise) and a
//                    heavier chromatic aberration default (cheap digicam
//                    lens fringing) - deliberately modeling the "digicam"
//                    capture aesthetic specifically, not a claim that every
//                    2000s photo was digital (plenty were still film+print,
//                    which is what the baseline-only fade above covers).
//
// grainStyle: "film" (default) is the organic, luminance-weighted monochrome
// grain used by the three film decades. "digital" is used by the 2000s era
// to evoke early CCD-sensor noise instead: independent per-channel noise
// that doesn't peak in the midtones the way film grain does.
//
// Picking an era sets all six sliders as a starting point; manually touching
// any slider afterward deselects the era highlight (app.js
// `clearEraSelection`) since the combo no longer matches a preset exactly,
// but the dyeShiftStrength/grainStyle it set stay in effect until a
// different era is chosen or Reset is pressed.
export const ERAS = [
  {
    id: "era-70s",
    name: "'70s",
    tagline: "Strong dye-shift: reds deepen, blues & greens recede",
    dyeShiftStrength: 1.0,
    grainStyle: "film",
    sliders: { strength: 90, grain: 50, glow: 25, chromaticAberration: 8, lightLeaks: 20, age: 90 }
  },
  {
    id: "era-80s",
    name: "'80s",
    tagline: "Moderate dye-shift, warm and a little soft",
    dyeShiftStrength: 0.5,
    grainStyle: "film",
    sliders: { strength: 85, grain: 35, glow: 15, chromaticAberration: 8, lightLeaks: 10, age: 70 }
  },
  {
    id: "era-90s",
    name: "'90s",
    tagline: "Mostly even fade, faint dye-shift",
    dyeShiftStrength: 0.2,
    grainStyle: "film",
    sliders: { strength: 80, grain: 30, glow: 15, chromaticAberration: 10, lightLeaks: 5, age: 45 }
  },
  {
    id: "era-2000s",
    name: "2000s",
    tagline: "Digicam CCD noise, barely faded",
    dyeShiftStrength: 0,
    grainStyle: "digital",
    sliders: { strength: 75, grain: 25, glow: 10, chromaticAberration: 20, lightLeaks: 0, age: 15 }
  }
];

export function getEra(id) {
  return ERAS.find((e) => e.id === id) || null;
}
