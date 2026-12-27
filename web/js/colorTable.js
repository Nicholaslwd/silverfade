// Fast color pass for live updates while a slider moves. The exact pass runs once
// on a small grid of colors, and each pixel is then looked up between the nearest
// grid points. About five times faster at preview size, and usually within 1 of
// 255 of the exact result, which is still used on release, for saves and in the
// magnifier.

import { applyColorPass } from "./pixelPass.js";

const N = 25; // grid points per channel
const STEP_R = N * N * 4;
const STEP_G = N * 4;
const STEP_B = 4;
const STEP_ALL = STEP_R + STEP_G + STEP_B;

// For each channel value: the grid point below it, and how far past that it is.
const below = new Uint8Array(256);
const past = new Float32Array(256);
for (let v = 0; v < 256; v++) {
  const x = (v * (N - 1)) / 255;
  below[v] = Math.min(N - 2, Math.floor(x));
  past[v] = x - below[v];
}

const table = new Float32Array(N * N * N * 4);
let tableKey = "";

function updateTable(options) {
  const key = JSON.stringify(options);
  if (key === tableKey) return;
  let i = 0;
  for (let r = 0; r < N; r++) {
    for (let g = 0; g < N; g++) {
      for (let b = 0; b < N; b++) {
        table[i++] = (r * 255) / (N - 1);
        table[i++] = (g * 255) / (N - 1);
        table[i++] = (b * 255) / (N - 1);
        table[i++] = 255;
      }
    }
  }
  applyColorPass({ data: table }, options);
  tableKey = key;
}

export function applyColorTable({ data }, options) {
  updateTable(options);
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const x = past[r];
    const y = past[g];
    const z = past[b];
    // Tetrahedral interpolation: walk from the lower corner to the upper one,
    // taking the channel that is furthest along first.
    let first, second, hi, mid, lo;
    if (x >= y) {
      if (y >= z) { first = STEP_R; second = STEP_R + STEP_G; hi = x; mid = y; lo = z; }
      else if (x >= z) { first = STEP_R; second = STEP_R + STEP_B; hi = x; mid = z; lo = y; }
      else { first = STEP_B; second = STEP_R + STEP_B; hi = z; mid = x; lo = y; }
    } else if (z >= y) { first = STEP_B; second = STEP_G + STEP_B; hi = z; mid = y; lo = x; }
    else if (z >= x) { first = STEP_G; second = STEP_G + STEP_B; hi = y; mid = z; lo = x; }
    else { first = STEP_G; second = STEP_R + STEP_G; hi = y; mid = x; lo = z; }

    const p0 = below[r] * STEP_R + below[g] * STEP_G + below[b] * STEP_B;
    const p1 = p0 + first;
    const p2 = p0 + second;
    const p3 = p0 + STEP_ALL;
    const w0 = 1 - hi;
    const w1 = hi - mid;
    const w2 = mid - lo;
    data[i] = table[p0] * w0 + table[p1] * w1 + table[p2] * w2 + table[p3] * lo;
    data[i + 1] = table[p0 + 1] * w0 + table[p1 + 1] * w1 + table[p2 + 1] * w2 + table[p3 + 1] * lo;
    data[i + 2] = table[p0 + 2] * w0 + table[p1 + 2] * w1 + table[p2 + 2] * w2 + table[p3 + 2] * lo;
  }
}
