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
  const maxShift = 6 * (amount / 100);
  const cx = width / 2;
  const cy = height / 2;
  const maxDist = Math.hypot(cx, cy) || 1;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);
      const shift = maxShift * (dist / maxDist);
      const inv = dist === 0 ? 0 : shift / dist;
      const rx = clampInt(Math.round(x + dx * inv), 0, width - 1);
      const ry = clampInt(Math.round(y + dy * inv), 0, height - 1);
      const bx = clampInt(Math.round(x - dx * inv), 0, width - 1);
      const by = clampInt(Math.round(y - dy * inv), 0, height - 1);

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
  sctx.filter = "brightness(1.3)";
  sctx.drawImage(ctx.canvas, 0, 0, smallW, smallH);

  ctx.save();
  ctx.globalCompositeOperation = "screen";
  ctx.globalAlpha = Math.min(0.85, strength * 0.8);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(small, 0, 0, width, height);
  ctx.restore();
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

// Vignette + dust/scratches. The warm fade/lift part of "age" is handled in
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
  ctx.strokeStyle = "rgba(255,255,255,0.5)";
  const scratchCount = Math.round(4 * strength);
  for (let i = 0; i < scratchCount; i++) {
    ctx.globalAlpha = 0.5 * strength;
    const x = rand() * width;
    ctx.lineWidth = 1 + rand() * 1.5;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + (rand() - 0.5) * 40, height);
    ctx.stroke();
  }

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
