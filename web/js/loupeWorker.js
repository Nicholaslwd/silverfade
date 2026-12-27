// Renders small full-resolution pieces of the photo for the magnifier. The page
// ends this worker when the magnifier has been idle, which frees the photo.

import { createCanvas, decodeForExport } from "./canvas.js";
import { glowLayerFor, renderRegion } from "./pipeline.js";

let photo = null;
let preview = null;
let glow = null;
let glowKey = "";
const edited = createCanvas(1, 1);
const original = createCanvas(1, 1);

self.onmessage = async ({ data }) => {
  try {
    if (data.file) {
      photo = await decodeForExport(data.file);
      preview = data.preview;
    }
    const { region, settings } = data;
    const key = settings.glow > 0 ? JSON.stringify(settings) : "";
    if (key !== glowKey) {
      glow = key ? glowLayerFor(preview, settings) : null;
      glowKey = key;
    }
    renderRegion(photo, edited, settings, region, glow);
    original.width = region.width;
    original.height = region.height;
    original.getContext("2d").drawImage(photo, -region.x, -region.y);
    const result = {
      ...region,
      edited: edited.transferToImageBitmap(),
      original: original.transferToImageBitmap()
    };
    self.postMessage({ result }, [result.edited, result.original]);
  } catch (err) {
    self.postMessage({ error: String(err) });
  }
};
