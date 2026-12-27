// Press-and-hold magnifier. It shows the preview enlarged straight away, then
// lays the same spot over it at full resolution as soon as a worker has
// rendered it. Only a small tile is processed, never the whole photo.

import { request, startLoupeWorker } from "./renderer.js";

const SIZE = 170; // CSS pixels, matches .loupe
const PHOTO_PX_PER_CSS_PX = 1.5;
const TILE_MARGIN = 40; // extra photo pixels, so small movements need no render
const IDLE_MS = 10_000; // then the worker and its full-size photo are dropped

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function createLoupe({ canvas, stage, before, after, getPhoto }) {
  const ctx = canvas.getContext("2d");
  let engine = null; // { worker, file, busy }
  let idleTimer = null;
  let photo = null; // set while the loupe is open
  let view = null; // the square of the photo being shown, in full-size pixels
  let tile = null;

  function release() {
    clearTimeout(idleTimer);
    engine?.worker.terminate();
    engine = null;
  }

  function dropTile() {
    tile?.edited.close();
    tile?.original.close();
    tile = null;
  }

  function aim(clientX, clientY) {
    const rect = stage.getBoundingClientRect();
    const { width, height } = photo.fullSize;
    const size = Math.round(Math.min(SIZE * PHOTO_PX_PER_CSS_PX, Math.min(width, height) * 0.35));
    view = {
      size,
      x: clamp(((clientX - rect.left) / rect.width) * width - size / 2, 0, width - size),
      y: clamp(((clientY - rect.top) / rect.height) * height - size / 2, 0, height - size)
    };
    // Sit on the side of the screen the finger is not on.
    canvas.dataset.side = clientX < innerWidth / 2 ? "right" : "left";
  }

  function drawLayer(small, full, fromX, toX) {
    if (toX <= fromX) return;
    const { width, height } = photo.fullSize;
    const scale = canvas.width / view.size;
    ctx.save();
    ctx.beginPath();
    ctx.rect(fromX, 0, toX - fromX, canvas.height);
    ctx.clip();
    ctx.drawImage(small, -view.x * scale, -view.y * scale, width * scale, height * scale);
    if (full) {
      ctx.drawImage(full, (tile.x - view.x) * scale, (tile.y - view.y) * scale, tile.width * scale, tile.height * scale);
    }
    ctx.restore();
  }

  function draw() {
    const line = clamp(((photo.split * photo.fullSize.width - view.x) / view.size) * canvas.width, 0, canvas.width);
    drawLayer(before, tile?.original, 0, line);
    drawLayer(after, tile?.edited, line, canvas.width);
    if (line > 0 && line < canvas.width) {
      ctx.fillStyle = "#fff";
      ctx.fillRect(line - 1, 0, 2, canvas.height);
    }
  }

  const covered = () =>
    tile &&
    tile.x <= view.x &&
    tile.y <= view.y &&
    tile.x + tile.width >= view.x + view.size &&
    tile.y + tile.height >= view.y + view.size;

  function tileRegion() {
    const { width, height } = photo.fullSize;
    const x = Math.max(0, Math.floor(view.x) - TILE_MARGIN);
    const y = Math.max(0, Math.floor(view.y) - TILE_MARGIN);
    return {
      x,
      y,
      width: Math.min(width, Math.ceil(view.x + view.size) + TILE_MARGIN) - x,
      height: Math.min(height, Math.ceil(view.y + view.size) + TILE_MARGIN) - y
    };
  }

  // One tile at a time; when it arrives, the newest position is checked again.
  async function sharpen() {
    if (engine && engine.file !== photo.file) release();
    if (!engine) {
      const worker = startLoupeWorker();
      if (!worker) return;
      engine = { worker, file: photo.file, busy: false, ready: false };
    }
    const mine = engine;
    if (mine.busy) return;
    mine.busy = true;
    try {
      while (photo && !covered()) {
        const session = photo;
        const message = { region: tileRegion(), settings: session.settings };
        const transfer = [];
        if (!mine.ready) {
          message.file = session.file;
          message.preview = await createImageBitmap(session.preview);
          transfer.push(message.preview);
        }
        const result = await request(mine.worker, message, transfer);
        mine.ready = true;
        if (session !== photo) {
          result.edited.close();
          result.original.close();
          continue;
        }
        dropTile();
        tile = result;
        draw();
      }
    } catch (err) {
      console.warn("Magnifier could not load full resolution.", err);
      if (engine === mine) release();
    } finally {
      mine.busy = false;
    }
  }

  return {
    show(clientX, clientY) {
      clearTimeout(idleTimer);
      photo = getPhoto();
      if (!photo.file) {
        photo = null;
        return;
      }
      canvas.width = canvas.height = Math.round(SIZE * Math.min(devicePixelRatio || 1, 3));
      aim(clientX, clientY);
      draw();
      canvas.hidden = false;
      sharpen();
    },
    move(clientX, clientY) {
      if (!photo) return;
      aim(clientX, clientY);
      draw();
      sharpen();
    },
    hide() {
      photo = null;
      canvas.hidden = true;
      dropTile();
      clearTimeout(idleTimer);
      idleTimer = setTimeout(release, IDLE_MS);
    },
    release
  };
}
