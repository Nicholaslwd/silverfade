# Silverfade

A mobile-friendly, client-side-only photo film-look editor. Plain HTML/CSS/JS
(ES modules, no build step, no framework, no dependencies). Everything —
decode, color grading, effects, export — runs in the browser via Canvas2D.
Nothing is ever uploaded anywhere.

Full feature/design rationale: `notes/spec.md`.
How to add or tune a film look / effect: `skills/film-look/SKILL.md`.

## Running it

It's static but uses `type="module"` scripts, so it must be served over
`http://`, not opened via `file://`:

```bash
cd web && python3 -m http.server 8000
```

Then open `http://localhost:8000/`.

## Structure

```
web/
  index.html          structure + all controls
  css/styles.css       mobile-first dark theme
  manifest.webmanifest, icons/   name, colours and icons for the installed app
  sw.js                offline support: stores every app file under one version
  js/
    presets.js         profile + era DATA only (curves, split-tone, saturation, dyeShiftStrength) — no logic
    colorMath.js        generic color math: LUT builders, fast hue-sat scale, seeded RNG
    pixelPass.js        the one per-pixel pass: normalize → profile → strength → age-fade → levels
    effects.js           spatial/canvas-level effects: chromatic aberration, softness (blur), glow, light leaks, age vignette+dust
    pipeline.js          orchestrates pixelPass + effects, used for both live preview and full-res export
    canvas.js            canvas helpers that work on the page and in workers
    exportPhoto.js       full-size render + JPEG encode for Save
    renderWorker.js      worker entry point: runs preview renders and exports
    renderer.js          page side: sends work to the workers, falls back to the page
    loupe.js             press-and-hold magnifier (page side)
    loupeWorker.js       renders full-resolution tiles for the magnifier
    levels.js            the three-arrow Levels control
    deliverPhoto.js      share sheet / touch-and-hold on iPhone, download elsewhere
    app.js               DOM wiring only: upload, profile buttons, sliders, compare drag, save
```

Each file has one job. When changing a look or effect, you almost always
only touch `presets.js` (data) or `effects.js`/`pixelPass.js` (math) — not
`app.js`.

## Key design decisions (don't relitigate without reading notes/spec.md)

- **Profiles are per-pixel, context-independent transforms** — a tone curve
  + split-tone + hue-selective saturation. No
  histogram matching, no scene-adaptive logic. See spec for why.
- **Keep company names out** — no camera, film or paper brands, or their product and
  profile names, in code, notes or UI. Describe what a look does instead.
- **Input is assumed to be an iPhone photo**, which already has the phone's own
  contrast/saturation/tone-mapping baked in. A small fixed "de-punch"
  normalize step runs before every profile to pull the image back toward
  neutral first, so contrast and saturation don't double up. The profiles are
  tuned with this step in place.
- **Strength blends the whole profile result** (color pass) back toward the
  original per pixel, including for monochrome profiles — so "Hard Coal" at partial strength intentionally lets some original color
  bleed back through. That's expected, not a bug.
- **Resolution budget is in total pixel count, not longest-edge**
  (`fitCanvasToPixelBudget` in `app.js`) — bounds actual processing cost
  consistently regardless of aspect ratio. Editing uses one ~0.3MP
  copy so changes show quickly; Save re-renders the original
  at up to ~16MP. Both share the exact same
  `pipeline.js` `render()` function so preview and export always match,
  just at different sizes. There's no separate smaller "draft" tier for
  mid-drag anymore — see the slider-behavior bullet below for why it
  stopped being needed.
- **Sliders only re-render on release, not while dragging** — `input`
  events (fire continuously while dragging) only update the live number
  label; `change` (fires once, on release) is what actually calls
  `updatePreview()`. This was added *after* the `willReadFrequently` fix
  below and the resolution work, because even a fast render still read as
  lag when it competed with an active drag gesture for the main thread —
  the fix had to be behavioral (don't render mid-drag at all), not just
  computational (make the render faster). Don't re-add a render call to a
  slider's `input` handler.
- **Effect sizes must scale with the image** — sizes in `effects.js` are
  tuned at 2MP and multiplied by `effectScale()`. A fixed pixel size would
  look about 6x bigger in the 0.3MP preview than in a 12MP save.
- **Export caps at 16MP, not the photo's true original resolution** — a
  deliberate safety margin, not a quality cap. iOS Safari has historically
  hard-capped canvases at 4096×4096 (~16.78M px total) regardless of aspect
  ratio, *silently* producing a blank result (not an error) if exceeded;
  iOS 18 raised that to 8192×8192 (~67M px) but this app can't reliably
  detect which the visitor is on. 16MP is under the old universal limit and
  equals "original resolution" for any standard 12MP iPhone
  photo — verified: a 12MP test photo saves untouched at 4000×3000; a 48MP
  one saves scaled proportionally to exactly 16.0MP (4619×3464).
- **Pixel work and GPU-accelerated drawing use separate canvases** —
  `pipeline.js` does all `getImageData`/`putImageData` work (color pass,
  chromatic aberration) on a dedicated, reused canvas created with
  `{ willReadFrequently: true }` (a CPU-resident buffer), while the
  glow/light-leaks/age-vignette gradient and `drawImage` effects stay on the
  normal GPU-accelerated `destCanvas`. This was the actual fix for sluggish
  slider-dragging on real phones — researched and confirmed: reading pixels
  back from a GPU-backed canvas forces an expensive GPU→CPU sync on *every
  call*, regardless of how small the canvas is, so shrinking resolution
  alone (the preview was already ~2MP or less before this fix)
  doesn't touch this cost. Don't merge the two canvases/contexts back into
  one —
  `willReadFrequently` disables GPU acceleration for the *whole* context it's
  set on, so putting the gradient effects on the same context would trade
  this slowdown for a different one.
- **Rendering runs in Web Workers** (`renderer.js`) — one long-lived worker
  for the preview, plus a temporary one per save that is terminated to free
  its memory. Code reached from `pipeline.js` or `exportPhoto.js` must not
  touch `document`; use `createCanvas()`. Browsers without worker canvases
  (iOS before 16.4) render on the page, so test that path too.
- **The photo stays pinned and controls stay one line each** — see `notes/spec.md`
  "Photo pane", which also covers the magnifier and what new effects must support.
- **Installed app and offline** — add every new file in `web/` to `FILES` in
  `sw.js`, or it will be missing offline. Release only with `scripts/publish.sh`,
  which checks that list and sets the version; without a new version, people who
  already have the app keep the old files. The publishing repository is separate
  so this one's history stays private.
- **A 3D color LUT was researched and not implemented** — see
  `notes/spec.md` "Resolution handling".
- **File input must stay in the layout** (`.visually-hidden` CSS, not the
  `hidden` attribute) and must not have a `capture` attribute — both are
  real WebKit/iOS gotchas that broke picking an existing photo from the
  library. See `notes/spec.md` "Upload" before touching the upload markup.
- **Era is a discrete 5-stop slider, not buttons, and there's no plain
  "Age" slider anymore.** `ERAS` in `presets.js` runs from `'70s` to `00s`,
  then `Now` (no fade, the default); moving the slider picks an index and sets
  exactly two things from that era: `dyeShiftStrength` and a fixed
  fade-intensity (`age`, read by `pixelPass.js` the same as the old Age
  slider value). It deliberately does **not** touch
  Strength/Softness/Glow/Chromatic Aberration/Light Leaks - those are
  independent sliders. An earlier version had Era as 4 buttons that bundled
  *all six* sliders per decade (and also carried a `grainStyle` field, since
  removed along with Grain); that fought with wanting to dial in your own
  look while still picking "how faded," so it's gone - don't bring back
  button-based Era presets that touch every slider.
- **Never use `ctx.filter`** — Safari doesn't support it and silently
  ignores it, so the effect does nothing on an iPhone while passing every
  Chromium test. Softness first shipped broken this way.
- **Grain was removed and replaced with Softness** — a blur (box passes in
  plain JS, on the `willReadFrequently` canvas) instead of
  per-pixel noise. Modeled directly on a real reference photo showing the
  soft, low-acutance edges of an actual print/enlargement rather than a
  modern phone's sharpened "digital" look - 100 is meant to remove that
  digital crispness, not just add texture. This was a deliberate,
  instructed replacement, not an addition alongside Grain - don't
  reintroduce per-pixel grain noise without being asked, and note that
  `grainStyle` (the old "film"/"digital" texture variant tied to Era) went
  away with it, so the 2000s era is now distinguished only by its near-zero
  `dyeShiftStrength`.
- **`dyeShiftStrength` (0-1) models real dye chemistry, not vibes**:
  chromogenic prints lose cyan dye fastest, so real faded photos drift red/
  magenta while blue/green recede - a *content-proportional* asymmetry
  layered on top of a uniform baseline fade (contrast/saturation loss + flat
  paper-yellowing) that always applies when the era's fade amount is > 0.
  Based on photochemistry research, with 80s and 2000s checked against
  real reference prints (70s and 90s have not been): **70s = 1.0 (strongest - unstable cyan dye before the
  early-1980s papers), 80s = 0.5 (moderate/transitional), 90s = 0.2 (mild), 2000s
  = 0 (negligible)**. An earlier version had this backwards (70s="even"/no
  shift, 80s=strongest) - real photochemistry says the opposite. See
  `notes/spec.md` "Era: physical dye-fade model" for the sources and
  reasoning. Don't collapse the baseline and dye-shift into one blended
  formula; they're separate real mechanisms.
- **Reset must restore the whole state, not just sliders** — including
  Profile back to `PROFILES[0]` and Era back to `Now`. It regressed to
  sliders-only once already (image still looked edited after "reset"
  because the active Profile never changed); see `notes/spec.md` "Controls"
  for the exact contract.
- **Defaults: Strength 100, Era `Now` (no fade)** — product decisions. The
  decade fades are opt-in.

## Adding a profile or effect

See `skills/film-look/SKILL.md` — it has the exact data shape and worked
examples.

## Testing changes

There's no test suite (small enough app that it isn't warranted). To verify
UI changes, serve `web/` and drive it with a headless browser (Playwright
works; install once via `npx playwright install webkit chromium`, and always
test both: WebKit for iPhone, Chromium for Android) — upload a test
image, click through profiles, exercise sliders, check `console --errors`/
`page.on('pageerror')` for nothing thrown, and actually look at a screenshot.
Don't declare a visual change done without seeing it rendered.
