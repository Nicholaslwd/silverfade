// Photos that arrive from outside the file picker: shared to the installed app
// on Android, or copied in another app and pasted.

// sw.js puts a shared photo here for a moment. Keep the name the same in both.
const SHARED_CACHE = "shared-photo";

// The photo that opened the app, or null. Removes the stored copy.
export async function takeSharedPhoto() {
  if (!new URLSearchParams(location.search).has("shared")) return null;
  history.replaceState(null, "", "./");
  const cache = await caches.open(SHARED_CACHE);
  const stored = await cache.match("shared-photo");
  const photo = stored && new Blob([await stored.arrayBuffer()], { type: stored.headers.get("content-type") });
  await caches.delete(SHARED_CACHE);
  return photo || null;
}

export const canPaste = !!navigator.clipboard?.read;

// Returns the copied photo, or null if the clipboard has none.
export async function pastePhoto() {
  for (const item of await navigator.clipboard.read()) {
    // Phones may offer several versions; JPEG is the closest to the original.
    const type = item.types.find((t) => t === "image/jpeg") || item.types.find((t) => t.startsWith("image/"));
    if (type) return item.getType(type);
  }
  return null;
}
