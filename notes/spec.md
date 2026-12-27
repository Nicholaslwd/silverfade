# Silverfade — Spec

## What it is

A mobile-friendly web app for applying film-style looks to a photo,
entirely client-side. Upload a photo → pick a look → adjust strength and five
effect sliders → compare before/after → save. The photo
never leaves the device. The only thing sent is an anonymous usage count.

## Stack

Plain HTML, CSS, JavaScript (ES modules). No bundler, no framework, no
dependencies. Rendering is Canvas2D (`getImageData`/`putImageData` for pixel
work, standard canvas draw calls for spatial effects).

## Color pipeline model

This is the part worth understanding before touching `presets.js` or
`pixelPass.js`.

### How a profile works

A profile is a **fixed, per-pixel, scene-independent transform**. A given input
`(R,G,B)` always maps to the same output `(R',G',B')`, regardless of what's
elsewhere in the frame. There's no histogram analysis, no auto-adjustment to
"fit" a particular photo. That's *why* a look stays recognizably consistent
across completely different scenes.

Concretely, each profile here is three independent-per-pixel stages:
1. **Tone curve** — one curve (same shape per R/G/B channel) built from a
   handful of control points, interpolated into a 256-entry lookup table.
2. **Split-tone** — a luminance-weighted color cast: a tint added in the
   shadows, a different tint added in the highlights, blended by how dark/
   bright the pixel already is.
3. **Saturation and hue** — scale saturation, optionally with a smooth per-hue
   adjustment (`hues`). Vivid looks hold skin tones back so faces stay natural.

None of this looks at neighboring pixels or image-wide statistics. The
spatial effects (softness, glow, chromatic aberration, light leaks,
vignette/dust) are the opposite — they inherently depend on position or
neighbors — and are kept in a separate module (`effects.js`) for that
reason.

### The film base

Every look starts from the same **film base**, applied before the profile
(`FILM_BASE` in `colorMath.js`, `DYE_LIMIT` in `pixelPass.js`). Phone photos have
pure black, neutral white and very strong colour. Real color prints do not, and
looks tuned on prints turned harsh on phone photos. The base closes that gap:

- **Tone**: blacks lifted and slightly cool, whites cream.
- **Colour**: the stronger a color, the more it is held back. Skin barely changes;
  the strongest colors lose about half.
- **Foliage**: yellow-greens lose more color and move slightly toward green, because
  phones render leaves much brighter than prints do. Based on one print.
- **Sky**: cream whites take blue away, which turned pale blue skies mint green, so
  pale sky colors get some of it back (`SKY_BLUE`, `SKY_GREEN`).
- **Shadows**: deep shadows lose color (`SHADOW_CALM`), so black clothes stay black
  instead of turning navy.
- **Night**: a look's shadow tint fades toward pure black (`BLACK_TINT`), so night
  skies stay black instead of turning brown, green or plum.

Whites must not lean green: phone skies are a cool white, so the base keeps red above
green in the highlights. Check looks on an overcast sky, a clear
sky, a deep blue sky, a night sky, snow, dark clothes and foliage as well as on faces, in light and in shade.

It was measured from three prints, six phone photos and one video frame. Averages over the
19 colour looks, comparing the phone photos before and after with the prints:

| 0-255 scale | Prints | Phone, before | Phone, now |
|---|---|---|---|
| Darkest tones | 22.2 | 16.9 | 20.1 |
| Coolness of the blacks | 4.8 | 2.0 | 4.0 |
| Brightest tones | 209.3 | 223.9 | 219.6 |
| Warmth of the whites | 23.8 | 19.8 | 26.5 |
| Strongest colours | 70.3 | 102.8 | 78.9 |

The base is part of the look, so Strength 0 still gives the untouched photo. It
assumes a phone photo; a scan of an old print goes through it too and comes out a
little softer than it needs to, so lower Strength for those.

### Known limitation: wide-gamut color

iPhone photos are typically Display P3. Browsers convert P3 → sRGB
automatically when decoding into a canvas, so colors render correctly but
the most saturated end (deep reds/greens) is very slightly compressed
relative to the original wide-gamut file. Not addressed — minor, and fixing
it would require wide-gamut canvas APIs with poor cross-browser support.

## Profiles

27 profiles in three groups: **Silver Film** (10), **Pocket** (7) and
**Rangefinder** (10). The set is kept small on purpose, so add a look only by
replacing one. Pocket has two colour looks and five black and white ones that share
one punchy curve and differ only by lens filter.

Profile names are original: a word that evokes the look, a place or a use
(Newsstand Chrome for a muted documentary look). Never use a company's product or
profile name, or a variation of one.

| Profile | Group | Character |
|---|---|---|
| Provenance | Silver Film | Neutral baseline, mild contrast, small saturation boost |
| Newsstand Chrome | Silver Film | Muted yellows/oranges, deep shadow contrast, protected/soft highlights, cool-neutral highlight cast |
| Rainforest | Silver Film | High saturation and contrast, blues lean slightly purple |
| Chiffon | Silver Film | Soft contrast, skin nudged toward yellow, blues kept rich |
| True North | Silver Film | Faithful colour with harder tonality than the baseline |
| Studio Key | Silver Film | Portrait colour, slightly enhanced contrast, calmer reds |
| Drugstore Roll | Silver Film | High contrast, cyan-green shadows, magenta highlights, greens toward cyan |
| Amber Album | Silver Film | Amber highlights, rich detailed shadows, gentle contrast |
| Matinee | Silver Film | Lowest contrast, low saturation, blues toward cyan |
| Silver Thread | Silver Film | Crisp black and white with rich shadow detail |
| Positivo | Pocket | Punchy slide-film S-curve, deep blacks, cooler shadows, bold saturated reds |
| Negativo | Pocket | Lifted, muted; reds toward vermilion, greens toward blue, warm highlights |
| Red B&W | Pocket | Red filter: very dark skies and foliage, light skin and brick |
| Blue B&W | Pocket | Blue filter: pale skies, dark reds, skin and foliage |
| Green B&W | Pocket | Green filter: lighter foliage, darker skin and reds |
| Yellow B&W | Pocket | Yellow filter: slightly darker skies, natural skin |
| Orange B&W | Pocket | Orange filter: between Yellow and Red |
| House Blend | Rangefinder | Balanced, slightly richer reds, calmer greens |
| Repertory | Rangefinder | High contrast, soft saturation, warm slightly washed colour, strong reds |
| Gallery White | Rangefinder | Bright shadows, natural colour, subtle reddish tint |
| Overcast | Rangefinder | Muted palette, subtle contrast |
| Golden Hour | Rangefinder | Warm golden glow |
| Harbour | Rangefinder | Blue-green shades with warm highlights |
| First Reel | Rangefinder | Warm, gentle contrast, smooth highlights |
| Saffron Road | Rangefinder | Saturated primaries, warm skin, deep shadows |
| Front Page | Rangefinder | Brighter highlights, harder tones |
| Backstage | Rangefinder | Soft contrast, off-white highlights |

Each profile's curve points, tints and hue adjustments live in
`web/js/presets.js`, with comments on the data shape. They are tuned by hand
and by eye, so treat the described character, not the numbers, as the spec.

Limits: profiles are per-pixel, so they have no grain and no local contrast
effect.

## Controls

- **Profile** — the color science. One tab per group, each with a
  single row that swipes sideways: that group's colour looks, then its black and
  white ones. Never mix groups in a row.
- **Strength** (0–100, default 100) — blends the fully-graded pixel back
  toward the untouched original. Applies uniformly, including to monochrome
  profiles (so a partial-strength Red B&W intentionally lets some
  original color show through — a "faded" effect, not a bug).
- **Saturation** (-100 to 100, default 0) — how strong the photo's colors are going
  into the look. It acts before the look, so turning it down keeps the look's own
  tints and contrast; at -100 a colour look becomes a toned black and white. Off for
  black and white looks, whose lens filters depend on the colors.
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
  `effects.js`) - this runs on every live update as well as on Save, so it has
  to stay cheap.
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

All sliders (including Era and Levels) update the photo live while they move, and
once more on release. Live updates (`updatePreview(true)`) use `colorTable.js`, a
25-point grid of the exact color pass, and drop to a 0.1MP copy when Softness is on or
the device is slow. The release update is exact, so the final preview, saves and the
magnifier never use the table. One update runs at a time and later changes are merged,
so a slow phone skips updates rather than lagging. Browsers without worker canvases
update on release only, because rendering on the page's thread makes sliders stick.

**Reset** restores the *entire* edit state, not just the sliders: Profile
back to `PROFILES[0]` (Provenance), Era back to `Now`, and
Levels and Strength/Saturation/Softness/Glow/Chromatic Aberration/Light Leaks to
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
| 70s | **1.0** | Consumer color papers of this era had genuinely poor cyan dye stability even in dark storage - this is *the* well-documented "why do all my 70s photos look pink/orange" decade. |
| 80s | **0.5** | Straddles the early-1980s move to papers with much more stable cyan dye - the decade as a whole is transitional, noticeably milder than the 70s. A real 80s reference print checked against this showed warm, slightly soft/hazy color but still-saturated teals/blues, not a pink wash - consistent with "moderate," not maximal. |
| 90s | **0.2** | Post-reformulation papers were well-balanced across all three dyes; what fading exists is mostly the uniform baseline, with only a faint residual cyan-weak-link asymmetry. |
| 2000s | **0** | Negligible - long-life color papers were standard, and consumer printing was increasingly digital. A real early-2000s reference print checked against this showed only mild softness/warmth, no red/magenta cast - matching `dyeShiftStrength: 0`, i.e. baseline-only fade. |

**This is a correction, not the original design**: an earlier version had
70s as the "even" (no dye-shift) decade and 80s as the strong dye-shift
decade - backwards. Real photochemistry says the 70s (pre-reformulation) is
the most dramatic red-shift decade, and the 80s is transitional/moderate.
Sources: [Dye Fade, FilmCare.org](https://filmcare.org/vd_dyefade.php) and
[Print permanence, Wikipedia](https://en.wikipedia.org/wiki/Print_permanence).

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
2. Before that, Era was treated as a camera look for each decade via slider-preset bundles alone, with no dedicated fade model at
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

## Photo pane

The photo is pinned (`.photo-pane`, `position: sticky`) and at most 42% of the
screen high, so it stays visible at every control. Controls are one line each to
suit: keep new ones to a single row.

Gestures on the photo: drag or tap moves the before/after line, and holding for
280ms opens the magnifier. It sits on the side of the screen away from the finger.

**Magnifier** (`loupe.js`, `loupeWorker.js`): shows the preview enlarged at once,
then a full-resolution tile over it. `renderRegion()` processes only that tile
(about 335px square, 16-39ms on a Mac) plus the few surrounding pixels the
effects read (`effectReach()`). Tiles match a full render exactly, apart from
rounding, and small differences with Glow, whose layer comes from the preview.
Any new effect must accept a position within the full photo, or tiles will be
wrong. The worker holds the decoded photo and is ended 10 seconds after last use.
Without worker canvases (iOS before 16.4) only the enlarged preview shows.

## Photos from other apps

`incomingPhoto.js`. **Android**: the installed app appears in the share menu
(`share_target` in the manifest). The service worker keeps the photo on the phone,
reopens the app, and the app deletes that copy as it loads it. **iPhone**: web apps
cannot appear in the share menu, so "Paste a copied photo" reads the clipboard.

## Usage counts

`usage.js` sends these to a Google Sheet through the script in `counter/Code.gs`:
opens, looks tried (kept for 3 seconds, once per photo), saves with their slider
settings, files that would not open (file type only) and failed saves. Each carries
the phone type, installed or not, country and a random device code. Country comes from
the time zone setting, not from location. Never add photos, file names, photo metadata,
precise location or anything typed by the user. The footer lists what is counted, so
keep it accurate, and its off switch also deletes the device code. The address is
public, so the script only accepts exact formats. The app and script can be updated in
either order: each ignores what it does not know. Counts are estimates: offline use is
missed, and one person can appear as two devices.

## Before/after compare

Two canvases stacked (`beforeCanvas` = untouched decode, `afterCanvas` =
pipeline output), the top one clipped via CSS `clip-path` driven by a
`--split` custom property. Draggable directly on the image (see above)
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
  It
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
  (the default capture size) this cap never engages at all -
  "original resolution" and "under 16MP" are the same file. Only very-high-
  resolution captures (48MP mode) get scaled down, proportionally,
  to fit - see the Playwright-verified numbers in `CLAUDE.md`.
- **Where the photo goes** (`deliverPhoto.js`): on iPhone it should end up in
  Photos, which a web page can't write to directly. On https the share sheet opens
  ("Save Image"). On plain http, such as the Mac's Wi-Fi address,
  `navigator.share` does not exist, so the photo is shown to touch and hold.
  If Safari refuses to share because the render outlasted the tap, the same
  screen offers a fresh Save to Photos button. Android and
  computers download the file; on Android that shows in the gallery app.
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

**Third fix: Web Workers.** Renders on release still froze the sliders until
they finished, and Save froze the page for about 2 seconds. Both now run in
workers (`renderer.js`). Longest block in WebKit on a Mac: slider release
89ms to 10ms, 12MP save 1907ms to 10ms. Total save time is about the same;
the work moved, it did not shrink. Not yet measured on an iPhone.

**Fourth fix: a color table for live updates.** Rendering only on release was a
workaround for slow updates. With the table, an update takes 6-11ms with one
slider in use (57-59 updates a second, WebKit and Chrome on an M1 Mac) and 16-23ms with
everything on, against 36-68ms before. The average difference from the exact pass is
under 1 of 255, and the largest seen, with strong Levels, was 13. Not yet measured on
a phone; `?speed` shows it there.

## Explicitly out of scope (for now)

- Cropping/rotation
- Multiple simultaneous photos / batch export
- Any server component, account system, or cloud storage
