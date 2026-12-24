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
    presets.js         profile DATA only (curves, split-tone, saturation) — no logic
    colorMath.js        generic color math: LUT builders, HSL conversion, seeded RNG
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
