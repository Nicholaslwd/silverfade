// Offline support. All app files are stored together under one version, so a new
// release replaces every file at once and never mixes with the old one. It takes
// over the next time the app is fully closed and reopened.
//
// scripts/publish.sh fills in VERSION. Without a new VERSION, users who already
// have the app keep the old files.

const VERSION = "20261227002142";
const PREFIX = "silverfade-";
const CACHE = PREFIX + VERSION;

// Every file in web/ except this one. scripts/publish.sh checks the list.
const FILES = [
  "./",
  "css/styles.css",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/icon.svg",
  "index.html",
  "js/app.js",
  "js/canvas.js",
  "js/colorMath.js",
  "js/deliverPhoto.js",
  "js/effects.js",
  "js/exportPhoto.js",
  "js/levels.js",
  "js/loupe.js",
  "js/loupeWorker.js",
  "js/pipeline.js",
  "js/pixelPass.js",
  "js/presets.js",
  "js/renderer.js",
  "js/renderWorker.js",
  "manifest.webmanifest"
];

self.addEventListener("install", (event) => {
  // "reload" skips the browser's own cache, which could hold older files.
  const requests = FILES.map((file) => new Request(file, { cache: "reload" }));
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(requests)));
});

// Only older versions: a newer one may be stored and waiting to take over.
// Runs on every open too, because Safari can skip it during activation.
async function removeOldVersions() {
  const keys = await caches.keys();
  await Promise.all(keys.filter((key) => key.startsWith(PREFIX) && key < CACHE).map((key) => caches.delete(key)));
}

self.addEventListener("activate", (event) => event.waitUntil(removeOldVersions()));

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  if (request.mode === "navigate") event.waitUntil(removeOldVersions());
  event.respondWith(
    caches
      .open(CACHE)
      .then((cache) => cache.match(request, { ignoreSearch: true }))
      .then((stored) => stored || fetch(request))
  );
});
