// Spatial / canvas-level effects - anything that needs neighboring pixels or
// a pixel's position in the frame, so it can't live in the single per-pixel
// pass in pixelPass.js.

import { createCanvas } from "./canvas.js";
import { clampInt, mulberry32 } from "./colorMath.js";

// Effect sizes are tuned in pixels at 2MP. Scaling them by this keeps the small
// editing preview and the full-size save looking the same.
function effectScale(width, height) {
  return Math.sqrt((width * height) / 2_000_000);
}

function sampleChannel(data, width, height, x, y, channel) {
  const cx = clampInt(x, 0, width - 1);
  const cy = clampInt(y, 0, height - 1);
  const x0 = Math.floor(cx);
  const y0 = Math.floor(cy);
  const fx = cx - x0;
  const fy = cy - y0;
  const i = (y0 * width + x0) * 4 + channel;
  const right = x0 < width - 1 ? 4 : 0;
  const down = y0 < height - 1 ? width * 4 : 0;
  const top = data[i] + (data[i + right] - data[i]) * fx;
  const bottom = data[i + down] + (data[i + down + right] - data[i + down]) * fx;
  return top + (bottom - top) * fy;
}

// `frame` says where this canvas sits in the full photo, when it is only a part.
export function applyChromaticAberration(ctx, width, height, amount, frame = { x: 0, y: 0, width, height }) {
  if (amount <= 0) return;
  const src = ctx.getImageData(0, 0, width, height);
  const dst = ctx.createImageData(width, height);
  const sData = src.data;
  const dData = dst.data;
  const cx = frame.width / 2 - frame.x;
  const cy = frame.height / 2 - frame.y;
  // Shift grows linearly from 0 at the center to its maximum at the corners,
  // so one constant covers every pixel without a per-pixel sqrt. Shifts are
  // often under a pixel in the preview, hence the interpolated sampling.
  const k = (6 * effectScale(frame.width, frame.height) * (amount / 100)) / (Math.hypot(frame.width, frame.height) / 2);

  for (let y = 0; y < height; y++) {
    const sy = (y - cy) * k;
    for (let x = 0; x < width; x++) {
      const sx = (x - cx) * k;
      const i = (y * width + x) * 4;
      dData[i] = sampleChannel(sData, width, height, x + sx, y + sy, 0);
      dData[i + 1] = sData[i + 1];
      dData[i + 2] = sampleChannel(sData, width, height, x - sx, y - sy, 2);
      dData[i + 3] = sData[i + 3];
    }
  }
  ctx.putImageData(dst, 0, 0);
}

// The blurred, brightened copy that Glow lays over the photo. It has the same
// size whatever the photo's resolution, so the preview can supply it.
export function makeGlowLayer(source, width, height) {
  const shrink = 16 * effectScale(width, height);
  const smallW = Math.max(1, Math.round(width / shrink));
  const smallH = Math.max(1, Math.round(height / shrink));
  const small = createCanvas(smallW, smallH);
  const sctx = small.getContext("2d");
  sctx.drawImage(source, 0, 0, smallW, smallH);
  // 1.3x brightness by adding 30% of itself; Safari ignores ctx.filter.
  sctx.globalCompositeOperation = "lighter";
  sctx.globalAlpha = 0.3;
  sctx.drawImage(source, 0, 0, smallW, smallH);
  return small;
}

export function applyGlow(ctx, width, height, amount, layer = null) {
  if (amount <= 0) return;
  const strength = amount / 100;
  const small = layer || makeGlowLayer(ctx.canvas, width, height);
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
function softnessSigma(frame, amount) {
  return (amount / 100) * SOFTNESS_MAX_SIGMA * Math.min(frame.width, frame.height);
}

// How many pixels around a region affect it, so a part can match the whole.
export function effectReach(frame, { chromaticAberration, softness }) {
  const shift = 6 * effectScale(frame.width, frame.height) * (chromaticAberration / 100);
  return Math.ceil(shift + 4 * softnessSigma(frame, softness)) + 2;
}

export function applySoftness(ctx, width, height, amount, frame = { width, height }) {
  if (amount <= 0) return;
  const sigma = softnessSigma(frame, amount);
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

const DUST_SEED = 1977;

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

  // Fixed seed: the specks must land in the same places in preview and save.
  const rand = mulberry32(DUST_SEED);
  const scale = effectScale(width, height);
  ctx.save();
  ctx.fillStyle = "rgba(255,255,255,0.6)";
  const speckCount = Math.round(30 * strength);
  for (let i = 0; i < speckCount; i++) {
    const x = rand() * width;
    const y = rand() * height;
    const r = (0.5 + rand() * 1.2) * scale;
    ctx.globalAlpha = (0.15 + rand() * 0.3) * strength;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
