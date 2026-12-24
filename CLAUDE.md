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
  js/
    presets.js         profile + era DATA only (curves, split-tone, saturation, slider presets) — no logic
    colorMath.js        generic color math: LUT builders, fast hue-sat scale, seeded RNG
    pixelPass.js        the one per-pixel pass: normalize → profile → strength → age-fade → grain
    effects.js           spatial/canvas-level effects: chromatic aberration, glow, light leaks, age vignette+dust
    pipeline.js          orchestrates pixelPass + effects, used for both live preview and full-res export
    app.js               DOM wiring only: upload, profile buttons, sliders, compare drag, save
```

Each file has one job. When changing a look or effect, you almost always
only touch `presets.js` (data) or `effects.js`/`pixelPass.js` (math) — not
`app.js`.

## Key design decisions (don't relitigate without reading notes/spec.md)

- **Profiles are per-pixel, context-independent transforms** — a tone curve
  + split-tone + hue-selective saturation, exactly like a camera LUT. No
  histogram matching, no scene-adaptive logic. See spec for why.
- **No real Fuji/Ricoh data exists publicly** — profiles are built from
  documented *behavioral* descriptions (forum curve-dissection, published
  slider deltas), not actual extracted LUTs. They're approximations, named
  under original brands ("Silver Film", "Ficoh") rather than claiming to be
  the real thing.
- **Input is assumed to be an iPhone photo**, which already has Apple's own
  contrast/saturation/tone-mapping baked in. A small fixed "de-punch"
  normalize step runs before every profile to pull the image back toward
  neutral first, since the documented film-sim deltas assume a flatter
  starting point than Apple's rendering. This is *not* real camera-to-camera
  color matching (that would need calibration data that isn't public) — it's
  an honest, generic flatten-then-grade step.
- **Strength blends the whole profile result** (color pass) back toward the
  original per pixel, including for monochrome profiles — so "Hard
  Monochrome" at partial strength intentionally lets some original color
  bleed back through. That's expected, not a bug.
- **Live preview renders at a capped resolution** (1400px longest edge) for
  performance; **Save re-runs the full pipeline at up to 4096px** from the
  original decoded bitmap. The two paths share the exact same `pipeline.js`
  `render()` function so preview and export always match.
- **Two preview canvases, not one**: a 640px "draft" used while a slider is
  actively being dragged (`input` events) and the 1400px "full" one used on
  release (`change`) or for discrete actions (profile/era clicks). The full
  pipeline costs ~35ms at draft size vs. ~170ms at full size with every
  effect maxed — too slow to run on every drag frame, so dragging uses the
  cheap canvas and only pays the expensive one once, on release.
- **File input must stay in the layout** (`.visually-hidden` CSS, not the
  `hidden` attribute) and must not have a `capture` attribute — both are
  real WebKit/iOS gotchas that broke picking an existing photo from the
  library. See `notes/spec.md` "Upload" before touching the upload markup.
- **Eras** (`ERAS` in `presets.js`) are a second, independent axis from
  Profile — a one-click way to set all six sliders to a decade-flavored
  combination, plus two parameters: `grainStyle` (film vs. digital/CCD-ish
  noise) and `dyeShiftStrength` (see below). Profile is still the camera/
  film color science; Era is specifically about how a physical print has
  aged since.
- **`dyeShiftStrength` (0-1) models real dye chemistry, not vibes**:
  chromogenic prints lose cyan dye fastest, so real faded photos drift red/
  magenta while blue/green recede - a *content-proportional* asymmetry
  layered on top of a uniform baseline fade (contrast/saturation loss + flat
  paper-yellowing) that always applies when Age > 0. Verified against actual
  photochemistry research and real reference photos, not assumed: **70s =
  1.0 (strongest - pre-1982/83 Kodak/Fuji cyan instability), 80s = 0.5
  (moderate/transitional), 90s = 0.2 (mild), 2000s = 0 (negligible)**. An
  earlier version had this backwards (70s="even"/no shift, 80s=strongest) -
  real photochemistry says the opposite. See `notes/spec.md` "Era: physical
  dye-fade model" for the sources and reasoning. Don't collapse the baseline
  and dye-shift into one blended formula; they're separate real mechanisms.
- **Reset must restore the whole state, not just sliders** — including
  Profile back to `PROFILES[0]`. It regressed to sliders-only once already
  (image still looked edited after "reset" because the active Profile never
  changed); see `notes/spec.md` "Controls" for the exact contract.
- **Age defaults to 100, not 0** — it's meant to be on by default and
  reduced if unwanted, not opted into. Don't revert this default "to be
  safe"; it was a deliberate product decision.

## Adding a profile or effect

See `skills/film-look/SKILL.md` — it has the exact data shape and worked
examples.

## Testing changes

There's no test suite (small enough app that it isn't warranted). To verify
UI changes, serve `web/` and drive it with a headless browser (Playwright
works; install once via `npx playwright install chromium`) — upload a test
image, click through profiles, exercise sliders, check `console --errors`/
`page.on('pageerror')` for nothing thrown, and actually look at a screenshot.
Don't declare a visual change done without seeing it rendered.
