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
spatial effects (grain, glow, chromatic aberration, light leaks, vignette/
dust) are the opposite — they inherently depend on position or neighbors —
and are kept in a separate module (`effects.js`) for that reason.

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

Two fictional brands, chosen because the real brand names aren't used:
**Silver Film** (Fujifilm-inspired) and **Ficoh** (Ricoh GR-inspired).
Starting with 4, to be expanded after trying these:

Profile names are deliberately a letter or word off the real camera-menu
names they're inspired by (e.g. "Provina" not "Provia", "Positive Stock" not
"Positive Film") — close enough to signal the intended look, distinct enough
not to claim the proprietary name.

| Profile | Brand | Inspired by | Character |
|---|---|---|---|
| Provina | Silver Film | Fuji PROVIA/Standard | Neutral baseline, mild contrast, small saturation boost |
| Classic Chroma | Silver Film | Fuji Classic Chrome | Muted yellows/oranges, deep shadow contrast, protected/soft highlights, cool-neutral highlight cast |
| Positive Stock | Ficoh | Ricoh GR Positive Film | Punchy slide-film S-curve, deep blacks, cooler shadows, bold saturated reds |
| Hard Mono | Ficoh | Ricoh GR Hard Monochrome | Full desaturation to luminance, steep contrast, true crushed black point |

Each profile's exact curve points / tints / hue adjustments live in
`web/js/presets.js` with inline comments on the data shape. These are
*approximations* built from published descriptions, not pixel-accurate
reproductions — treat the look, not the numbers, as the spec.

## Controls

- **Profile** (pick one of the four, grouped by brand) — the color science.
- **Era** (70s / 80s / 90s / 2000s) — an orthogonal shortcut, independent of
  Profile. Picking one sets all six sliders below at once to a combination
  evocative of that decade's typical camera: the three film decades reuse
  the organic grain (below); the 2000s era switches to a "digital" grain
  character (independent per-channel noise, evoking early CCD-sensor noise,
  which reads as faintly colored rather than organic) and leans harder on
  chromatic aberration (cheap-lens fringing) while dialing vignette/age back
  (digicams are newer, don't need as much "aged" fading). Manually moving
  any slider afterward deselects the era highlight, since the combination no
  longer matches a preset exactly — see `ERAS` in `presets.js`.
- **Strength** (0–100, default 70) — blends the fully-graded pixel back
  toward the untouched original. Applies uniformly, including to monochrome
  profiles (so a partial-strength Hard Mono intentionally lets some
  original color show through — a "faded" effect, not a bug).
- **Grain** (0–100) — noise, luminance-weighted-monochrome ("film" style,
  peaks in midtones) or per-channel ("digital" style, set by Era — see
  above).
- **Glow** (0–100) — cheap bloom: downscale the frame ~16x (free blur),
  screen-blend it back over the full-res image.
- **Chromatic Aberration** (0–100) — radial per-channel pixel shift (red
  shifted outward, blue shifted inward), magnitude proportional to distance
  from center. Implemented as a single constant scale factor on each pixel's
  offset-from-center vector rather than a per-pixel `sqrt`/divide (the two
  are mathematically equivalent — see the comment in `effects.js`), which
  matters for interactive performance since this runs on every drag frame.
- **Light Leaks** (0–100) — two fixed warm radial gradients (opposite
  corners), screen-blended.
- **Age** (0–100) — three parts: a warm fade/lift curve (done in the pixel
  pass, cheap), a radial vignette (multiply-blended), and sparse
  deterministically-seeded dust specks (seeded by image dimensions so they
  don't flicker between re-renders of the same photo). An earlier version
  also drew full-height scratch lines here; removed - at any real strength
  they read as a rendering bug rather than a deliberate texture.

All six sliders re-render on every `input` event, coalesced through a single
`requestAnimationFrame` so rapid dragging doesn't queue up redundant work.
See "Resolution handling" below for how dragging stays smooth despite the
per-frame cost of the full pipeline.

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

The full pipeline (color pass + four spatial effects) is too expensive to
re-run at full preview resolution on every `input` event of a dragged
slider on a phone-class CPU without stuttering — measured around 35ms at a
640px working size vs. ~170ms at 1400px with every effect near-maximum.
Rather than trying to make the heavy case faster than that, the app avoids
paying the expensive cost *while dragging*:

- **Draft canvas** (640px longest edge): used for every slider `input`
  event (fires continuously while dragging) - cheap enough to stay smooth.
- **Full canvas** (1400px longest edge): used once on slider `change`
  (fires once, when the drag/tap ends) for a final sharp render, and for
  any discrete action (profile/era click, reset). Both canvases are built
  once at image load from the same decoded `ImageBitmap`; `app.js`'s
  `scheduleRender(useFull)` picks which one to render from, coalesced
  through a single `requestAnimationFrame` either way.
- **Save**: re-decodes from the original `ImageBitmap` at up to 4096px
  longest edge and runs the *same* `pipeline.render()` function at that
  resolution, so the saved file isn't limited to preview quality but is
  still capped to avoid pathological memory use on extremely large photos.
- EXIF orientation is handled via `createImageBitmap(file, { imageOrientation:
  "from-image" })`, so portrait photos taken on an iPhone come in upright.

## Explicitly out of scope (for now)

- Cropping/rotation
- Multiple simultaneous photos / batch export
- More than 4 profiles (add after user feedback on these — see
  `skills/film-look/SKILL.md` for how)
- Any server component, account system, or cloud storage
