// Spatial / canvas-level effects - anything that needs neighboring pixels or
// a pixel's position in the frame, so it can't live in the single per-pixel
// pass in pixelPass.js.

import { clampInt, mulberry32, hashDims } from "./colorMath.js";

export function applyChromaticAberration(ctx, width, height, amount) {
  if (amount <= 0) return;
  const src = ctx.getImageData(0, 0, width, height);
  const dst = ctx.createImageData(width, height);
  const sData = src.data;
  const dData = dst.data;
  const cx = width / 2;
  const cy = height / 2;
  const maxDist = Math.hypot(cx, cy) || 1;
  // Displacement is radial and scales linearly with distance from center
  // (0 at center, maxShift at the corner): shift = maxShift*(dist/maxDist),
  // and the unit vector toward each pixel is (dx/dist, dy/dist), so the
  // actual per-axis displacement (dx/dist)*shift simplifies to dx*k for a
  // single constant k - no per-pixel sqrt/division needed.
  const k = (6 * (amount / 100)) / maxDist;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const rx = clampInt(Math.round(x + dx * k), 0, width - 1);
      const ry = clampInt(Math.round(y + dy * k), 0, height - 1);
      const bx = clampInt(Math.round(x - dx * k), 0, width - 1);
      const by = clampInt(Math.round(y - dy * k), 0, height - 1);

      const di = (y * width + x) * 4;
      const ri = (ry * width + rx) * 4;
      const bi = (by * width + bx) * 4;

      dData[di] = sData[ri];
      dData[di + 1] = sData[di + 1];
      dData[di + 2] = sData[bi + 2];
      dData[di + 3] = sData[di + 3];
    }
  }
  ctx.putImageData(dst, 0, 0);
}

export function applyGlow(ctx, width, height, amount) {
  if (amount <= 0) return;
  const strength = amount / 100;
  const smallW = Math.max(1, Math.round(width / 16));
  const smallH = Math.max(1, Math.round(height / 16));
  const small = document.createElement("canvas");
  small.width = smallW;
  small.height = smallH;
  const sctx = small.getContext("2d");
  sctx.drawImage(ctx.canvas, 0, 0, smallW, smallH);
  // 1.3x brightness by adding 30% of itself; Safari ignores ctx.filter.
  sctx.globalCompositeOperation = "lighter";
  sctx.globalAlpha = 0.3;
  sctx.drawImage(ctx.canvas, 0, 0, smallW, smallH);

  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.globalAlpha = Math.min(0.85, strength * 0.8);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(small, 0, 0, width, height);
  ctx.restore();
}

// Gaussian sigma at 100, as a fraction of the photo's short side. Measured from
// the edges of a real 1980s print (0.0012-0.0013).
const SOFTNESS_MAX_SIGMA = 0.0013;

// Fractional edge weights keep the blur continuous at the sub-pixel radii used here.
function boxBlurRows(src, dst, width, height, radius) {
  const whole = Math.floor(radius);
  const frac = radius - whole;
  const norm = 1 / (2 * radius + 1);
  const last = width - 1;
  for (let y = 0; y < height; y++) {
    const row = y * width * 4;
    for (let c = 0; c < 3; c++) {
      const base = row + c;
      let sum = 0;
      for (let k = -whole; k <= whole; k++) {
        sum += src[base + clampInt(k, 0, last) * 4];
      }
      for (let x = 0; x < width; x++) {
        const left = x - whole - 1;
        const right = x + whole + 1;
        const leftEdge = src[base + (left < 0 ? 0 : left) * 4];
        const rightEdge = src[base + (right > last ? last : right) * 4];
        dst[base + x * 4] = (sum + frac * (leftEdge + rightEdge)) * norm;
        const leaving = x - whole;
        sum += rightEdge - src[base + (leaving < 0 ? 0 : leaving) * 4];
      }
    }
    for (let i = row + 3; i < row + width * 4; i += 4) dst[i] = 255;
  }
}

function transpose(src, dst, width, height) {
  const from = new Uint32Array(src.buffer);
  const to = new Uint32Array(dst.buffer);
  const block = 32;
  for (let by = 0; by < height; by += block) {
    const yEnd = Math.min(by + block, height);
    for (let bx = 0; bx < width; bx += block) {
      const xEnd = Math.min(bx + block, width);
      for (let y = by; y < yEnd; y++) {
        for (let x = bx; x < xEnd; x++) to[x * height + y] = from[y * width + x];
      }
    }
  }
}

// Inverts the variance of a box with fractional edge weights, so preview and
// export stay equally soft even when the blur is under a pixel wide.
function boxRadiusForVariance(variance) {
  const whole = Math.floor((Math.sqrt(1 + 12 * variance) - 1) / 2);
  const size = 2 * whole + 1;
  const wholeVariance = (whole * (whole + 1)) / 3;
  const frac = (size * (variance - wholeVariance)) / (2 * ((whole + 1) ** 2 - variance));
  return whole + frac;
}

// Done by hand because Safari has no CanvasRenderingContext2D.filter: setting
// ctx.filter there is silently ignored. Three box passes approximate a Gaussian.
export function applySoftness(ctx, width, height, amount) {
  if (amount <= 0) return;
  const sigma = (amount / 100) * SOFTNESS_MAX_SIGMA * Math.min(width, height);
  const radius = boxRadiusForVariance((sigma * sigma) / 3);

  const image = ctx.getImageData(0, 0, width, height);
  const a = image.data;
  const b = new Uint8ClampedArray(a.length);
  boxBlurRows(a, b, width, height, radius);
  boxBlurRows(b, a, width, height, radius);
  boxBlurRows(a, b, width, height, radius);
  transpose(b, a, width, height);
  boxBlurRows(a, b, height, width, radius);
  boxBlurRows(b, a, height, width, radius);
  boxBlurRows(a, b, height, width, radius);
  transpose(b, a, height, width);
  ctx.putImageData(image, 0, 0);
}

export function applyLightLeaks(ctx, width, height, amount) {
  if (amount <= 0) return;
  const strength = amount / 100;
  const maxDim = Math.max(width, height);

  ctx.save();
  ctx.globalCompositeOperation = "screen";

  const g1 = ctx.createRadialGradient(
    width * 0.85, height * 0.1, 0,
    width * 0.85, height * 0.1, maxDim * 0.6
  );
  g1.addColorStop(0, `rgba(255,170,60,${0.55 * strength})`);
  g1.addColorStop(0.5, `rgba(255,90,40,${0.25 * strength})`);
  g1.addColorStop(1, "rgba(255,90,40,0)");
  ctx.fillStyle = g1;
  ctx.fillRect(0, 0, width, height);

  const g2 = ctx.createRadialGradient(
    width * 0.1, height * 0.95, 0,
    width * 0.1, height * 0.95, maxDim * 0.5
  );
  g2.addColorStop(0, `rgba(255,60,90,${0.35 * strength})`);
  g2.addColorStop(1, "rgba(255,60,90,0)");
  ctx.fillStyle = g2;
  ctx.fillRect(0, 0, width, height);

  ctx.restore();
}

// Vignette + dust specks. The warm fade/lift part of "age" is handled in
// pixelPass.js (cheap, per-pixel); this is just the spatial half.
export function applyAgeOverlay(ctx, width, height, amount) {
  if (amount <= 0) return;
  const strength = amount / 100;

  ctx.save();
  const vignette = ctx.createRadialGradient(
    width / 2, height / 2, Math.min(width, height) * 0.3,
    width / 2, height / 2, Math.max(width, height) * 0.75
  );
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, `rgba(10,8,6,${0.55 * strength})`);
  ctx.fillStyle = vignette;
  ctx.globalCompositeOperation = "multiply";
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  const rand = mulberry32(hashDims(width, height));
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  const speckCount = Math.round(30 * strength);
  for (let i = 0; i < speckCount; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const r = 0.5 + rand() * 1.2;
    ctx.globalAlpha = (0.15 + rand() * 0.3) * strength;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
