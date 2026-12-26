# Silverfade — Spec

## What it is

A mobile-friendly web app for applying film/lens-inspired looks to a photo,
entirely client-side. Upload a photo → pick a look → adjust strength and five
effect sliders → compare before/after → save. No server, no network calls,
no analytics — the photo never leaves the device.

## Stack

Plain HTML, CSS, JavaScript (ES modules). No bundler, no framework, no
dependencies. Rendering is Canvas2D (`getImageData`/`putImageData` for pixel
work, standard canvas draw calls for spatial effects).

## Color pipeline model

This is the part worth understanding before touching `presets.js` or
`pixelPass.js`.

### How a film-simulation profile actually works

Camera film simulations (Fuji's Provia/Classic Chrome/etc., Ricoh's Positive
Film/Monochrome modes/etc.) are **fixed, per-pixel, scene-independent
transforms** — functionally identical to a 3D LUT. A given input `(R,G,B)`
always maps to the same output `(R',G',B')`, regardless of what's elsewhere
in the frame. There's no histogram analysis, no auto-adjustment to "fit" a
particular photo. That's *why* a simulation looks recognizably consistent
across completely different scenes.

Concretely, each profile here is three independent-per-pixel stages:
1. **Tone curve** — one curve (same shape per R/G/B channel) built from a
   handful of control points, interpolated into a 256-entry lookup table.
2. **Split-tone** — a luminance-weighted color cast: a tint added in the
   shadows, a different tint added in the highlights, blended by how dark/
   bright the pixel already is.
3. **Hue-selective saturation** — convert to HSL, scale saturation by a base
   multiplier further modulated by a per-hue lookup table (e.g. "yellows and
   oranges desaturate more than blues").

None of this looks at neighboring pixels or image-wide statistics. The
spatial effects (softness, glow, chromatic aberration, light leaks,
vignette/dust) are the opposite — they inherently depend on position or
neighbors — and are kept in a separate module (`effects.js`) for that
reason.

### Why there's a "de-punch" step before grading

No real Fuji/Ricoh LUT data, sensor color matrices, or neutral-rendering
numbers are publicly published — everything here is reverse-engineered from
documented *behavior* (forum curve-dissection threads, published slider
deltas, written descriptions of each look), not extracted from an actual
camera. That's an intentional, honestly-scoped limitation: we don't have the
calibration data (a chart shot on both an iPhone and a real Fuji/Ricoh body,
or each sensor's spectral/color-matrix data) that true camera-to-camera
matching would require, so we don't pretend to do it.

What we do instead: assume the input is an iPhone photo, which has already
been through Apple's own rendering (Smart HDR/Deep Fusion tone-mapping,
Apple's own contrast/saturation bias) by the time it's a JPEG/HEIC file —
there's nothing to "simulate" there, the pixels already reflect it. Since
real film-sim curves are documented as deltas from each camera's own flatter
neutral baseline (not from an already-punchy phone JPEG), applying them at
full strength directly to an iPhone photo would double up contrast and
saturation. So a small, fixed, always-on **normalize pass** (`pixelPass.js`,
`NORMALIZE_PULL`/`NORMALIZE_SAT`) pulls the image gently toward neutral
*before* the profile curve runs — standard practice in color grading (LUTs
are designed for flat/log input, so you flatten first), scoped honestly to
"pull toward generic neutral," not "match a specific unknowable sensor."

### Known limitation: wide-gamut color

iPhone photos are typically Display P3. Browsers convert P3 → sRGB
automatically when decoding into a canvas, so colors render correctly but
the most saturated end (deep reds/greens) is very slightly compressed
relative to the original wide-gamut file. Not addressed — minor, and fixing
it would require wide-gamut canvas APIs with poor cross-browser support.

## Profiles

57 profiles in three groups, named so the real brand names aren't used:
**Silver Film** (Fujifilm-inspired, 21), **Ficoh** (Ricoh GR-inspired, 16) and
**Rangefinder** (Leica-inspired, 20). They cover the current Fujifilm film
simulations, the GR III/GR IV Image Controls plus the two extra tones of the GR IV
Monochrome, and the Leica Looks, as listed in December 2026.

Profile names are original, with a nod to the inspiration: a word that evokes
the look, its era or its use (Newsstand Chrome for the photojournalism look).
Never take the real camera name and change a letter or a word.

| Profile | Brand | Inspired by | Character |
|---|---|---|---|
| Provenance | Silver Film | Fuji PROVIA/Standard | Neutral baseline, mild contrast, small saturation boost |
| Newsstand Chrome | Silver Film | Fuji Classic Chrome | Muted yellows/oranges, deep shadow contrast, protected/soft highlights, cool-neutral highlight cast |
| Rainforest | Silver Film | Fuji Velvia/Vivid | High saturation and contrast, blues lean slightly purple |
| Chiffon | Silver Film | Fuji ASTIA/Soft | Soft contrast, skin nudged toward yellow, blues kept rich |
| True North | Silver Film | Fuji REALA ACE | Faithful colour with harder tonality than the baseline |
| Studio Key | Silver Film | Fuji PRO Neg. Hi | Portrait colour, slightly enhanced contrast, calmer reds |
| Studio Fill | Silver Film | Fuji PRO Neg. Std | Soft gradation, open shadows, calmer reds |
| Drugstore Roll | Silver Film | Fuji CLASSIC Neg. | High contrast, cyan-green shadows, magenta highlights, greens toward cyan |
| Amber Album | Silver Film | Fuji NOSTALGIC Neg. | Amber highlights, rich detailed shadows, gentle contrast |
| Matinee | Silver Film | Fuji ETERNA/Cinema | Lowest contrast, low saturation, blues toward cyan |
| Gunmetal | Silver Film | Fuji ETERNA Bleach Bypass | Low saturation with high contrast |
| Blossom Season | Silver Film | Fuji FORTE CHROME (X-T6) | More saturation and contrast than Velvia, softer ends, cooler blues |
| Silver Thread | Silver Film | Fuji ACROS | Crisp black and white with rich shadow detail |
| Silver Thread Yellow | Silver Film | Fuji ACROS+Ye | Slightly more contrast, darker blues |
| Silver Thread Red | Silver Film | Fuji ACROS+R | Much more contrast, very dark blues and greens |
| Silver Thread Green | Silver Film | Fuji ACROS+G | Darker reds and skin, lighter foliage |
| Plain Grey | Silver Film | Fuji MONOCHROME | Standard black and white, flatter than Silver Thread |
| Plain Grey Yellow | Silver Film | Fuji MONOCHROME+Ye | Slightly more contrast, darker blues |
| Plain Grey Red | Silver Film | Fuji MONOCHROME+R | More contrast, very dark blues |
| Plain Grey Green | Silver Film | Fuji MONOCHROME+G | Darker reds and skin |
| Tea Stain | Silver Film | Fuji SEPIA | Sepia toned |
| Positivo | Ficoh | Ricoh GR Positive Film | Punchy slide-film S-curve, deep blacks, cooler shadows, bold saturated reds |
| Hard Coal | Ficoh | Ricoh GR Hard Monochrome | Full desaturation to luminance, steep contrast, true crushed black point |
| Pocket Daily | Ficoh | Ricoh Standard | Neutral, very slightly cool |
| Neon Kiosk | Ficoh | Ricoh Vivid | Standard with saturation and contrast pushed |
| Negativo | Ficoh | Ricoh Negative Film | Lifted, muted; reds toward vermilion, greens toward blue, warm highlights |
| Tin Roof | Ficoh | Ricoh Bleach Bypass | Low saturation, high contrast |
| Attic Box | Ficoh | Ricoh Retro | Lifted blacks, dull whites, warm highlights over cool shadows |
| Wrong Chemistry | Ficoh | Ricoh Cross Processing | Yellow-green highlights, blue shadows, hard contrast |
| Every Shadow | Ficoh | Ricoh HDR Tone | Compressed range with strong colour; no local contrast effect |
| Late Show | Ficoh | Ricoh Cinema (Yellow) | Warm highlights, reds and blues still clear |
| Subway Reel | Ficoh | Ricoh Cinema (Green) | Cool green highlights, overall cold |
| Pavement | Ficoh | Ricoh Monotone | Standard black and white |
| Soft Ash | Ficoh | Ricoh Soft Monotone | Lifted shadows, gentle highlights |
| Midnight Ink | Ficoh | Ricoh Hi-Contrast B&W | Crushed blacks and blown whites; no grain |
| Concrete | Ficoh | Ricoh Solid (GR IV Monochrome) | Harder curve than Pavement, softer than Hard Coal |
| Gravel | Ficoh | Ricoh Grainy (GR IV Monochrome) | Nostalgic tone, held highlights and shadows; no grain |
| House Blend | Rangefinder | Leica Standard | Balanced, slightly richer reds, calmer greens |
| Open Window | Rangefinder | Leica Natural | Natural colour, gentle contrast |
| Market Day | Rangefinder | Leica Vivid | Dynamic and lively, reds strongest |
| Repertory | Rangefinder | Leica Classic | High contrast, soft saturation, warm slightly washed colour, strong reds |
| Gallery White | Rangefinder | Leica Contemporary | Bright shadows, natural colour, subtle reddish tint |
| Curtain Call | Rangefinder | Leica Eternal | High contrast, strong saturation, slight magenta tint |
| Overcast | Rangefinder | Leica Chrome | Muted palette, subtle contrast |
| Cold Linen | Rangefinder | Leica Bleach | Muted saturation, cool blue cast |
| Golden Hour | Rangefinder | Leica Brass | Warm golden glow |
| Harbour | Rangefinder | Leica Teal | Blue-green shades with warm highlights |
| First Reel | Rangefinder | Leica Cine | Warm, gentle contrast, smooth highlights |
| Clean Slate | Rangefinder | Leica Pure | Subtle contrast, clean colour, controlled highlights |
| Saffron Road | Rangefinder | Leica Steve McCurry Artist Look | Saturated primaries, warm skin, deep shadows |
| Morning Paper | Rangefinder | Leica Monochrome Natural | Natural, understated black and white |
| Front Page | Rangefinder | Leica Monochrome High Contrast | Brighter highlights, harder tones |
| Sterling | Rangefinder | Leica Silver | Undocumented: a guess from the name. Bright midtones, clean whites |
| Blueprint | Rangefinder | Leica Blue | Cold blue toning |
| Aubergine | Rangefinder | Leica Selenium | Selenium toning: purple-brown shadows, near-neutral highlights |
| Old Letter | Rangefinder | Leica Sepia | Sepia toning, paler than Tea Stain |
| Backstage | Rangefinder | Leica Greg Williams Artist Look | Tri-X style: soft contrast, off-white highlights |

Each profile's exact curve points / tints / hue adjustments live in
`web/js/presets.js` with inline comments on the data shape. These are
*approximations* built from published descriptions, not pixel-accurate
reproductions — treat the look, not the numbers, as the spec.

Known gaps: the makers publish short descriptions, not numbers, so the direction of
each look is researched but the amounts are our judgement. Sterling is a guess,
because no description of Leica Silver was found. Profiles are per-pixel, so
grain (Midnight Ink, Gravel, Backstage) and local contrast (Every Shadow) are not
reproduced. The plain black and white looks are close to each other, as in the
cameras.

Sources: [Fujifilm film simulations](https://www.fujifilm-x.com/global/products/film-simulation/),
[Forte Chrome](https://www.fujirumors.com/fujifilm-brings-back-fujichrome-fortia-with-new-forte-chrome-film-simulation/),
[Ricoh GR IV](https://us.ricoh-imaging.com/products/gr-iv),
[GR IV Monochrome](https://us.ricoh-imaging.com/products/gr-iv-monochrome),
[Cinema Yellow/Green](https://note.com/yudai_photograph/n/n6ad9a1d97b3e?hl=en),
[Leica Looks](https://leica-camera.com/en-int/photography/leica-looks),
[Leica Cine and Pure](https://www.l-camera-forum.com/topic/429308-new-cinema-looks-cine-pure/),
[list of the 20 Leica Looks](https://www.robinschimko.com/shop/p/leica-looks-for-lightroom).

## Controls

- **Profile** — the color science. One tab per brand, each with a
  single row that swipes sideways: that brand's colour looks, then its black and
  white ones. Never mix brands in a row.
- **Strength** (0–100, default 100) — blends the fully-graded pixel back
  toward the untouched original. Applies uniformly, including to monochrome
  profiles (so a partial-strength Hard Coal intentionally lets some
  original color show through — a "faded" effect, not a bug).
- **Levels** — one tone bar with three arrows (`levels.js`). Darks sets what
  becomes black, Highs what becomes white, and Mids which tone lands on middle
  grey (left brightens, right darkens). Mids is stored as a fraction of the gap
  between the other two, so moving an outer arrow keeps its balance. Applied
  last in the pixel pass, after Strength and the Era fade, so it can bring
  black back into a faded photo; Glow, Light Leaks and the vignette come after.
- **Softness** (0–100, default 0) — optical/print softness: a Gaussian-like
  blur (three box passes each way, plain JS in `applySoftness`). At 100 the
  sigma is 0.13% of the photo's short side, measured from the edges of a
  real 1980s print, so 100 matches that print's edge softness. It scales
  with image size so preview and export look equally soft. It does not use
  `ctx.filter`: Safari doesn't support it and silently ignores it. Replaced a
  "Grain" slider (per-pixel luminance-weighted monochrome noise, with a
  `grainStyle` "film"/"digital" texture variant tied to Era) - removed
  outright rather than kept alongside Softness, per direct instruction;
  don't reintroduce grain noise without being asked.
- **Glow** (0–100, default 0) — cheap bloom: downscale the frame (16x at 2MP, scaled with image size) (free
  blur), screen-blend it back over the full-res image.
- **Chromatic Aberration** (0–100, default 0) — radial per-channel pixel
  shift (red shifted outward, blue shifted inward), magnitude proportional
  to distance from center. Implemented as a single constant scale factor on
  each pixel's offset-from-center vector rather than a per-pixel
  `sqrt`/divide (the two are mathematically equivalent — see the comment in
  `effects.js`) - cheap constant-factor wins like this still matter even
  though renders are no longer triggered continuously while dragging (see
  below), since the same code also runs on every full-resolution settle and
  on Save.
- **Light Leaks** (0–100, default 0) — two fixed warm radial gradients
  (opposite corners), screen-blended.
- **Era** — a discrete 5-stop slider (`'70s` / `'80s` / `'90s` / `00s` / `Now`), not
  a continuous 0-100 dial and not buttons. It **replaced** a plain 0-100
  "Age" slider: `Now` applies no fade and is the default. Moving it sets two things
  at once: `dyeShiftStrength` and a fixed fade intensity (the old "Age"
  amount) baked into that decade - see "Era: physical dye-fade model" below
  for what it means. Era is **not** "what film stock/camera was used"
  (that's Profile's job) and it does **not** touch
  Strength/Softness/Glow/Chromatic Aberration/Light Leaks - those stay
  fully independent sliders. Defaults to `Now` on load and on Reset. The fade itself has three
  parts: a color-shift (done in the pixel pass, cheap — see "Era: physical
  dye-fade model"), a radial vignette (multiply-blended), and sparse
  deterministically-seeded dust specks (fixed seed and scaled radius, so they match in preview and save and
  don't flicker between re-renders of the same photo). An earlier version
  also drew full-height scratch lines here; removed - at any real strength
  they read as a rendering bug rather than a deliberate texture. An even
  earlier version had Era as four preset buttons that bundled *all six*
  sliders together, and also carried a `grainStyle` ("film"/"digital" grain
  texture) field; both are gone now that Grain itself no longer exists -
  buttons forced grain/glow/etc. to specific values whenever you picked a
  decade, which fought with wanting to dial in your own look while still
  picking "how faded."

All sliders (including Era) are deliberately asymmetric about when they
update what: the `input` event (fires continuously while dragging) only
updates the live number/label readout - cheap text, never competing with
the render pipeline for the main thread, so the thumb always tracks the
touch exactly. The actual image only re-renders once, on `change` (fires
once, when the drag/tap ends), with later changes
merged into one follow-up render. This was a deliberate correction: rendering on
every `input` event was the original design, and still felt sluggish on a
real phone even after the willReadFrequently/resolution fixes below -
because *any* main-thread work competing with an active drag gesture reads
as lag, independent of how fast that work actually is. Don't reintroduce a
render on `input` - see "Resolution handling" below for what else was tried
first.

**Reset** restores the *entire* edit state, not just the sliders: Profile
back to `PROFILES[0]` (Provenance), Era back to `Now`, and
Levels and Strength/Softness/Glow/Chromatic Aberration/Light Leaks to
`DEFAULT_SLIDERS` in `app.js`. An earlier version only reset the sliders
and left whatever
Profile was active, so the image still looked edited after "reset" - if
Reset ever again stops producing `PROFILES[0]` + era `Now` + default
sliders, that's this regression back.

## Era: physical dye-fade model

Chromogenic color prints are three stacked dye layers (cyan, magenta,
yellow). Cyan is typically the least stable and fades first, which is why
real aged color photos characteristically drift toward red/magenta while
losing blue/green fidelity, rather than fading evenly - the asymmetry is the
point, not a side effect. Crucially, this asymmetric drift and a separate
*uniform* fade (contrast/saturation loss + flat paper-base yellowing, which
happens to every print regardless) aren't alternatives - real prints get
both, just in different proportions depending on dye generation. So
`pixelPass.js`'s age block always applies the uniform baseline when Age > 0,
then layers the asymmetric drift on top scaled by `dyeShiftStrength` (0-1,
part of `currentSettings()`, read from the selected Era stop; `Now` has Age 0, so none
of this applies):

- **Baseline (always applied)**: the *same* lift/pulldown formula applied
  identically to R, G, and B (true uniform fade - no channel gets special
  treatment because of its own color), plus a small **flat** warm nudge
  (same fixed amount added to every pixel regardless of that pixel's own
  color, modeling paper-base yellowing).
- **Dye-shift (scaled by `dyeShiftStrength × Age`)**: red is lifted
  **proportional to how much red is already there**, while green and blue
  are each pulled down proportional to their own value - content-dependent,
  unlike the baseline above.

`dyeShiftStrength` by era, corrected after researching actual photochemistry
(see sources below) and checking against real reference prints from the
80s and early 2000s (the 70s and 90s values rest on the research alone):

| Era | `dyeShiftStrength` | Why |
|---|---|---|
| 70s | **1.0** | Kodak/Fuji consumer papers of this era (e.g. Ektacolor 37 RC/74 RC) had genuinely poor cyan dye stability even in dark storage - this is *the* well-documented "why do all my 70s photos look pink/orange" decade. |
| 80s | **0.5** | Straddles Kodak's 1982-83 reformulation (Kodacolor HR / Ektacolor Plus, ~50x better cyan stability in testing) - the decade as a whole is transitional, noticeably milder than the 70s. A real 80s reference print checked against this showed warm, slightly soft/hazy color but still-saturated teals/blues, not a pink wash - consistent with "moderate," not maximal. |
| 90s | **0.2** | Post-reformulation papers were well-balanced across all three dyes; what fading exists is mostly the uniform baseline, with only a faint residual cyan-weak-link asymmetry. |
| 2000s | **0** | Negligible - Fuji Crystal Archive/equivalent Kodak papers (~60yr dark-storage claims) were standard, and consumer printing was increasingly digital. A real early-2000s reference print (Konica paper stock) checked against this showed only mild softness/warmth, no red/magenta cast - matching `dyeShiftStrength: 0`, i.e. baseline-only fade. |

**This is a correction, not the original design**: an earlier version had
70s as the "even" (no dye-shift) decade and 80s as the strong dye-shift
decade - backwards. Real photochemistry says the 70s (pre-reformulation) is
the most dramatic red-shift decade, and the 80s is transitional/moderate.
Sources: Wilhelm Imaging Research's *The Permanence and Care of Color
Photographs* (accelerated-aging data on Ektacolor 37 RC vs. 74 RC cyan
fade rates), [FilmCare.org - Dye Fade](https://filmcare.org/vd_dyefade.php),
[Print permanence - Wikipedia](https://en.wikipedia.org/wiki/Print_permanence),
[Kodacolor - Wikipedia](https://en.wikipedia.org/wiki/Kodacolor_(still_photography)),
[Early Kodacolor Print Deterioration](https://www.photomemorabilia.co.uk/Colour_Darkroom/Kodacolor_Print_Deterioration.html).

The 2000s era's near-zero `dyeShiftStrength` means it's barely distinguished
from "no fade at all" on its own now that the `grainStyle` "digital" CCD
noise texture it used to carry is gone (removed along with Grain itself -
see "Controls" above). If you want a digicam-era look, turn up Chromatic
Aberration yourself for lens fringing - it's an independent slider Era
doesn't touch. Vignette and dust (the spatial half of the fade, in
`effects.js`) aren't gated by `dyeShiftStrength` and still apply at
whatever intensity the selected era's fixed fade amount gives, since those
represent lens/scan artifacts rather than print dye.

Two earlier versions of Era are worth knowing about so neither comes back:
1. Era as four buttons that bundled *all six* sliders together per decade
   (grain/glow/chromatic aberration/light leaks included) and also carried
   a `grainStyle` field. Removed because it fought with wanting to dial in
   your own look while still picking "how faded" - now Era only sets
   `dyeShiftStrength` and the fade amount; the other five sliders
   (including Softness, which also didn't exist yet at that point) are
   independent.
2. Before that, Era modeled "what a 70s/80s/90s camera's film stock looked
   like" via slider-preset bundles alone, with no dedicated fade model at
   all - conflating what Profile and Age already separate (Profile = camera
   rendering, Age/Era = print aging) and not grounded in anything beyond
   vibes.

Don't re-introduce either - Era is a single discrete slider, scoped to the
dye-fade axis only.

## Upload

The file input is triggered by clicking/tapping its `<label>` (standard
HTML - no JS needed to open the picker). Two mobile-Safari-specific gotchas
to not reintroduce:
- The input must be visually hidden via the `.visually-hidden` CSS pattern
  (absolutely positioned, 1x1px, clipped), **not** the `hidden` attribute.
  `hidden` sets `display:none`, and WebKit can refuse to open the native
  file-picker sheet from a label pointing at a `display:none` input.
- Don't add a `capture` attribute (e.g. `capture="environment"`). It biases
  iOS toward opening the camera directly instead of showing the full
  "Photo Library / Take Photo / Browse" action sheet - which breaks picking
  an existing photo, the primary use case here (e.g. aging an old photo).
`createImageBitmap` is wrapped in try/catch; failures (corrupt file,
unsupported format) surface as a message in `#uploadError` rather than
failing silently.

## Before/after compare

Two canvases stacked (`beforeCanvas` = untouched decode, `afterCanvas` =
pipeline output), the top one clipped via CSS `clip-path` driven by a
`--split` custom property. Draggable directly on the image (pointer events)
and via a visually-hidden range input for keyboard accessibility — both stay
in sync.

## Resolution handling

Budget is in **total pixel count (megapixels)**, not longest-edge, so it
bounds actual per-pixel processing cost consistently regardless of a
photo's aspect ratio (`fitCanvasToPixelBudget` in `app.js`):

- **Preview canvas** (~0.3MP): the only resolution used while actively
  editing - built once at image load from the decoded `ImageBitmap`, and
  rendered into on any slider `change` (fires once, when a drag/tap ends)
  or discrete action (profile click, reset), via `app.js`'s
  `updatePreview()`: one render at a time, and changes made meanwhile are
  merged into one follow-up render.
  There's no separate smaller "draft" tier for *during* a drag - see
  "Controls" above for why that's no longer needed: sliders don't trigger a
  render on `input` at all anymore, only on release, so every render
  already happens at most once per gesture rather than continuously. It
  was ~2MP until the sliders were still freezing during each render on a
  phone; 0.3MP is about 6x faster (WebKit on a Mac, every effect on: 46ms
  vs 284ms). The cost is that the preview is visibly softer than the saved
  photo on a high-density screen. Effect sizes go through `effectScale()`
  so their proportions match between preview and save.
- **Save** (~16MP cap): decodes the original file again and runs
  the *same* `pipeline.render()` function at up to 16 million total pixels.
  This is a safety cap, not a quality one: iOS Safari has historically hard
  capped canvases at 4096×4096 (~16.78M px) regardless of aspect ratio,
  silently producing a blank result rather than an error if exceeded; iOS 18
  raised that to 8192×8192 (~67M px), but this app has no reliable way to
  detect which the visitor is running, so it stays under the older,
  universal limit rather than gambling. For a standard 12MP iPhone photo
  (the default non-ProRAW capture size) this cap never engages at all -
  "original resolution" and "under 16MP" are the same file. Only very-high-
  resolution captures (ProRAW/48MP mode) get scaled down, proportionally,
  to fit - see the Playwright-verified numbers in `CLAUDE.md`.
- **Where the photo goes** (`deliverPhoto.js`): phones should end up in Photos,
  which a web page can't write to directly. On https the share sheet opens
  ("Save Image"). On plain http, such as the Mac's Wi-Fi address,
  `navigator.share` does not exist, so the photo is shown to touch and hold.
  If Safari refuses to share because the render outlasted the tap, the same
  screen offers a fresh Save to Photos button. Computers download the file.
- EXIF orientation is handled via `createImageBitmap(file, { imageOrientation:
  "from-image" })`, so portrait photos taken on an iPhone come in upright.

### Why editing felt slow - two separate fixes, not one

This took two rounds to actually resolve, and both are worth keeping in
mind since either regressing on its own would bring the lag back:

1. **Resolution wasn't the bottleneck.** Draft/preview were already well
   under 1-2MP before this was investigated - shrinking them further
   wouldn't have helped. The real cost, confirmed by researching documented
   mobile-browser Canvas2D behavior: `getImageData`/`putImageData` on a
   canvas backed by the default GPU-accelerated surface forces an expensive
   GPU→CPU readback sync on *every call*, independent of resolution -
   invisible in a desktop benchmark, a real stall on a phone. `pipeline.js`
   now does all pixel-level work (`getImageData`/`putImageData`, color
   pass, chromatic aberration) on a dedicated, reused canvas created with
   `{ willReadFrequently: true }`, which backs it with a CPU-resident
   buffer instead. The GPU-accelerated `destCanvas` is reserved for the
   `drawImage`/gradient-based spatial effects (glow, light leaks, age
   vignette) - setting `willReadFrequently` on a context used for *those*
   would have traded one slowdown for another, since it disables GPU
   acceleration for the whole context, not just the pixel-read calls.
2. **Even after fix 1, re-rendering on every slider `input` event still
   felt sluggish on a real phone.** The lesson: *any* main-thread work
   competing with an active drag gesture reads as lag, no matter how fast
   that work actually is in isolation - a render that completes in a few
   milliseconds can still make a 120Hz touch-tracking slider feel behind
   the finger if it's competing for the same thread on every frame. The
   fix was behavioral, not computational: sliders (see "Controls" above)
   now only update their live number label on `input`, and only trigger an
   actual re-render once, on `change` (release). The thumb's own movement
   is native browser behavior and was never actually the slow part.

**Considered and explicitly not done** (don't attempt these without new
evidence that 1-2 above aren't enough, profiled on a real device - not
assumed from general advice): baking the profile's tone-curve/split-tone/
saturation chain into a precomputed 3D color LUT (a standard technique in
real color-grading tools) was researched and rejected for now - our
per-pixel math is already cheap (a handful of multiply-adds, no trig/
matrix ops), and a 3D LUT's scattered 8-corner memory reads are large
enough (a 33³ grid is ~430KB) to risk being *less* cache-friendly than the
current small 256-entry 1D LUTs, not more - a plausible wash or regression,
not a confirmed win, for real complexity cost.

**Third fix: Web Workers.** Renders on release still froze the sliders until
they finished, and Save froze the page for about 2 seconds. Both now run in
workers (`renderer.js`). Longest block in WebKit on a Mac: slider release
89ms to 10ms, 12MP save 1907ms to 10ms. Total save time is about the same;
the work moved, it did not shrink. Not yet measured on an iPhone.

## Explicitly out of scope (for now)

- Cropping/rotation
- Multiple simultaneous photos / batch export
- Any server component, account system, or cloud storage
