---
name: film-look
description: Use when adding, tuning, or debugging a film/lens look (Silver Film or Ficoh profile), the decade Era slider (70s/80s/90s/00s), or a creative effect (softness/blur, glow, chromatic aberration, light leaks) in the Silverfade app. Covers the data shape for profiles and eras, where each effect lives, and the reasoning behind the color pipeline so changes stay consistent with the rest of the app.
---

# Film look & effect authoring for Silverfade

Read `notes/spec.md` first for the full rationale ("Color pipeline model").
This skill is the condensed, task-oriented version for making changes.

## Mental model

A **profile** (Silver Film or Ficoh look) is a pure per-pixel color
transform: tone curve → split-tone → hue-selective saturation. No profile
code ever looks at neighboring pixels or image-wide stats — that's what
makes it behave like a real camera LUT. All profile data lives in
`web/js/presets.js`; all profile *math* lives in `web/js/pixelPass.js` +
`web/js/colorMath.js`. Keep it that way — don't add spatial logic to a
profile.

An **effect** (softness/blur, glow, chromatic aberration, light leaks, the
Era fade's vignette/dust) is the opposite: it's inherently spatial
(position, blur, neighbors) and lives in `web/js/effects.js`, applied after
the color pass by `web/js/pipeline.js`.

Every profile and effect is driven by the **iPhone-input assumption**: the
photo already has Apple's own contrast/saturation baked in, so a fixed
"de-punch" normalize runs before any profile grades the image. Don't
re-tune individual profiles to compensate for this — if the overall look
feels too punchy or too flat across the board, adjust `NORMALIZE_PULL`/
`NORMALIZE_SAT` in `pixelPass.js` instead, since that's the shared
assumption all profiles are calibrated against.

## Adding a new profile

1. Pick what it's inspired by and research its documented character the same
   way the original four were built: forum curve-dissection threads,
   published slider deltas, written descriptions — not an actual extracted
   LUT (none are public for Fuji/Ricoh). Note in a comment what it's
   approximating and from where, so the next person can tell approximation
   from invention.
2. Add an entry to the `PROFILES` array in `web/js/presets.js`:

```js
{
  id: "my-new-look",           // kebab-case, used in filenames and DOM data-id
  brand: "Silver Film",         // or "Ficoh", or a new brand — must match a
                                 // data-brand slug in index.html's profile-row
                                 // divs (brand.toLowerCase().replace(/\s+/g,"-"))
  name: "My New Look",
  tagline: "One short descriptive line shown under the name",
  curve: [[0,0],[32,24],[96,80],[160,170],[224,230],[255,255]],
  satBase: 1.0,                 // uniform saturation multiplier
  hueAdjust: [                  // optional, hue ranges in degrees 0-360
    { start: 20, end: 70, mult: 0.8 }   // e.g. mute yellows/oranges
  ],
  splitTone: {                  // optional, omit entirely for no color cast
    shadowTint: [-6, 3, 6],     // added to [r,g,b] in shadows
    shadowEdge: 0.4,             // luminance (0-1) where shadow weight hits 0
    highlightTint: [-5, 0, -4],
    highlightEdge: 0.6           // luminance where highlight weight hits 1
  },
  monochrome: false              // true desaturates to luminance before curve output
}
```

3. If it's a new brand, add a `.profile-group` + `.profile-row[data-brand=...]`
   block in `index.html` (copy the existing Silver Film/Ficoh markup).
4. No other file needs to change — `app.js` builds the picker UI and
   `pixelPass.js` reads the generic shape above for any profile.

### Tuning a curve

`curve` points are `[input 0-255, output 0-255]`, linearly interpolated into
a 256-entry LUT, same curve applied to R, G and B. Must start at `[0,0]` and
end at `[255,255]` (or a value just under 255 for highlight protection, e.g.
Classic Chroma ends at `[255,246]` to model a soft highlight rolloff).
General shapes:
- **S-curve (more contrast/punch)**: push shadow points down, highlight
  points up relative to identity.
- **Protected/soft highlights**: end point below 255, and flatten the last
  segment (small rise over a large input range).
- **Crushed blacks**: push the first non-zero point down hard, e.g.
  `[32, 14]` instead of `[32, 30]`.
- **Lifted/faded blacks**: push the first non-zero point up, e.g. `[32, 44]`.

### Tuning split-tone / saturation

- `shadowEdge`/`highlightEdge` are luminance (0–1) thresholds, not pixel
  values — weight is 1 at the extreme and falls off linearly to the edge.
- `hueAdjust` ranges can wrap past 360 (e.g. `{start:340,end:20,...}` covers
  reds across the 0° boundary) — see `inHueRange` in `colorMath.js`.
- Keep `satBase` and `hueAdjust` multipliers conservative (0.7–1.3-ish) —
  remember the normalize pass already pulled saturation down ~6% before any
  profile-specific adjustment runs.

## Adding or tuning an Era

Era is a single discrete slider in the UI (`#era`, min 0 / max 3 / step 1 -
not buttons, and there's no separate "Age" slider anymore; Era replaced
it). Each of the 4 stops is one entry in the `ERAS` array in
`web/js/presets.js`, modeling how a *physical print* from that decade has
chemically aged by now — not what camera/film stock was popular then
(that's Profile's job). An era entry is just:

```js
{
  id: "era-70s",
  name: "'70s",            // shown in the output readout + tick label
  tagline: "...",           // tick label's title/tooltip only
  dyeShiftStrength: 1.0,    // 0-1, see below
  age: 90                   // fixed fade-intensity this era applies (0-100, same scale the old Age slider used)
}
```

Era and Profile are orthogonal: moving the Era slider doesn't touch
`state.profileId`, and picking a Profile doesn't touch
`state.eraId`/`dyeShiftStrength`. Era also does **not** touch
Strength/Softness/Glow/Chromatic Aberration/Light Leaks - `app.js`'s
`applyEraByIndex()` only ever sets `state.dyeShiftStrength` and
`state.eraId` (which `currentSettings()` reads `.age` from via
`getEra()`). **Don't make Era set the other five sliders again** - an
earlier version had Era as 4 buttons that bundled all six sliders per
decade (plus a `grainStyle` "film"/"digital" texture field, removed along
with the Grain slider itself), which fought with wanting to dial in your
own look while still picking "how faded." If you want a slider's value to
vary by era, that's a sign it belongs in `ERAS` as a new named field (like
`age` or `dyeShiftStrength`), read explicitly in `currentSettings()` - not
a return to auto-setting the general sliders.

`pixelPass.js`'s age block always applies a uniform baseline fade when the
era's `age` is > 0 (contrast/saturation loss + flat paper-yellowing, same
for every pixel regardless of its own color), then layers a content-
proportional red-up/green-blue-down shift on top, scaled by
`ageF * dyeShiftStrength`. These are two distinct real mechanisms, not two
alternative "styles" — every era gets the baseline; `dyeShiftStrength` only
controls how much of the asymmetric part additionally applies. **Don't
revert to mutually-exclusive fade "modes"** (an even earlier version had
`"even"`/`"dyeShift"`/`"none"` as exclusive branches, which couldn't
represent "mostly uniform with a little asymmetry" - exactly what the 90s
needed, and what real prints do).

The current `dyeShiftStrength` values (70s=1.0, 80s=0.5, 90s=0.2, 2000s=0)
were corrected after researching actual film/print dye-stability history
and checking 80s and 2000s against real reference prints - don't
change them back toward "70s=mild/even, 80s=strongest" without re-deriving
from sources; that was the original (wrong) assumption. See `notes/spec.md`
for the citations.

To add an era (e.g. a 5th decade), add an entry to `ERAS` — `app.js`'s
`buildEraTicks()` renders its tick label automatically, and the slider's
`max` attribute in `index.html` needs to go from `3` to `4` (or
`ERAS.length - 1`, if you'd rather compute it in `app.js` than hardcode it
in markup - either is fine, just keep them in sync).

## Adding or tuning an effect

All five live in `web/js/effects.js` as `(ctx, width, height, amount)`
functions (amount is 0–100 from its slider), called in a fixed order by
`web/js/pipeline.js`'s `render()`. To add a new one:
1. Write the function in `effects.js` following the existing signature.
2. Call it from `pipeline.js` in the position that makes sense relative to
   the existing order (color pass → chromatic aberration → softness → glow
   → light leaks → age overlay).
3. Add a slider to `index.html`'s `.controls` block (copy an existing
   `.control` div, matching `id`s to what you pass through
   `currentSettings()` in `app.js`) and add its id to `SLIDER_IDS` in
   `app.js`.

If the effect needs deterministic-but-varied texture (like age's dust), seed
`mulberry32` from `colorMath.js` with a fixed constant rather than raw
`Math.random()`, so it doesn't flicker on every re-render of the same photo.

Never use `ctx.filter` (`blur()`, `brightness()` and so on): Safari ignores
it silently. For a blur, reuse the box passes in `applySoftness`, and scale
the radius by image size so preview and export match.

**Size**: multiply every pixel size (shift, radius, shrink factor) by
`effectScale(width, height)`, or the 0.3MP preview and the save won't match.

**Performance**: any per-pixel loop you add runs once per render at the
~0.3MP preview size (`app.js`'s `updatePreview`, triggered on
slider `change`/release - not continuously while dragging, see
`notes/spec.md` "Controls") and again at up to ~16MP on Save. Avoid
`Math.hypot`/`sqrt` or divisions inside the innermost loop if a cheaper
equivalent exists (see how `applyChromaticAberration` reduced a per-pixel
`sqrt` to one constant computed outside the loop) — per-pixel
constant-factor cost compounds fast at millions of pixels, especially at
Save's higher resolution. If your effect needs `getImageData`/
`putImageData`, do it on `pipeline.js`'s dedicated `willReadFrequently`
pixel canvas (see its top-of-file comment), not on the GPU-accelerated
`destCanvas` that the gradient/`drawImage` effects use — mixing the two on
one context is the exact mobile-Safari slowdown that canvas setup exists to
avoid. Measure with the pattern in the next section before assuming a
change is fine — resolution and JS-side constant-factor work are not the
only costs that matter here; two documented, confirmed-by-research/testing
ones are `getImageData`/`putImageData` forcing a GPU→CPU readback sync on a
GPU-backed canvas (independent of resolution), and *any* main-thread work
at all competing with an active drag gesture reading as lag regardless of
how fast that work is (see `notes/spec.md`, "Why editing felt slow...").
That second one is why sliders don't render on `input` anymore at all -
don't add a new control that renders continuously while being dragged.

## Verifying a change

There's no test suite. After changing a profile or effect:

```bash
cd web && python3 -m http.server 8000   # must be served, not opened via file://
```

Then drive it with a headless browser (Playwright is the known-working
option — `npx playwright install webkit chromium` once; always test
in WebKit, since the target is iPhone Safari, then a short script that
navigates, uploads a sample image, clicks the profile/slider you changed,
and screenshots the result). Actually look at the screenshot and check for
thrown console errors — don't declare a visual change correct without
seeing it render.

Two things worth doing deliberately rather than by habit:
- **Upload-related changes**: `setInputFiles('#fileInput', path)` bypasses
  the native OS picker entirely, so it can't catch a regression like the
  `hidden`-attribute/`capture`-attribute bug this skill exists partly to
  prevent. Test the actual click path instead:
  `page.waitForEvent('filechooser')` raced against `page.click('#dropzone')`,
  then `chooser.setFiles(path)`.
- **Performance-sensitive changes**: don't estimate — measure, and not just
  in a desktop headless browser, and not just render timing in isolation.
  `page.evaluate` can `import('./js/pipeline.js')` directly and time
  `render()` in a loop against synthetic ~0.3MP and ~12MP canvases with every slider
  near max, using `performance.now()` — useful for catching regressions in
  the JS math itself, but it will *not* surface GPU-readback-sync costs the
  way a real phone does, and it can't surface "fast in isolation but still
  feels laggy while dragging" at all, since that's a main-thread-contention
  problem, not a raw-speed one (both turned out to be true here - see
  `notes/spec.md` "Why editing felt slow"). Treat a desktop timing pass as
  a floor, not proof of mobile performance or of a smooth drag feel, and
  prefer testing a real change on an actual phone over the LAN (see
  `CLAUDE.md` "Running it") when in doubt - especially for anything
  touching slider event wiring.
