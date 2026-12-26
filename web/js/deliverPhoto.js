// Hands a finished photo to the user. On iPhone a download lands in Files, and
// web pages can't write to Photos directly, so iPhones get the share sheet
// ("Save Image") or, on plain http where sharing is unavailable, the photo itself
// to touch and hold. On Android a download already appears in the gallery app.

const userAgent = navigator.userAgent;
const isAndroid = /Android/i.test(userAgent);
const isIOS =
  /iPhone|iPad|iPod/.test(userAgent) ||
  (userAgent.includes("Macintosh") && navigator.maxTouchPoints > 1); // iPads say they are Macs

const dialog = document.getElementById("photoDialog");
const image = document.getElementById("photoResult");
const hint = document.getElementById("photoHint");
const shareBtn = document.getElementById("photoShareBtn");
const downloadBtn = document.getElementById("photoDownloadBtn");
const closeBtn = document.getElementById("photoCloseBtn");

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// Returns "shared", "cancelled" or "blocked". Safari blocks sharing when the tap
// that asked for it is too long ago, which a slow full-size render can cause.
async function share(file) {
  try {
    await navigator.share({ files: [file] });
    return "shared";
  } catch (err) {
    return err.name === "AbortError" ? "cancelled" : "blocked";
  }
}

function showDialog(file, canShare) {
  const url = URL.createObjectURL(file);
  image.src = url;
  hint.textContent = canShare
    ? "Tap Save to Photos, then choose Save Image."
    : "Touch and hold the photo, then tap Save to Photos.";
  shareBtn.hidden = !canShare;
  shareBtn.onclick = async () => {
    if ((await share(file)) === "shared") dialog.close();
  };
  downloadBtn.onclick = () => download(file, file.name);
  closeBtn.onclick = () => dialog.close();
  dialog.onclose = () => {
    image.removeAttribute("src");
    URL.revokeObjectURL(url);
  };
  dialog.showModal();
}

// Resolves to the message to show under the Save button.
export async function deliverPhoto(blob, filename) {
  if (!isIOS) {
    download(blob, filename);
    return isAndroid
      ? "Saved. Look in Downloads in your photos app."
      : "Saved to your downloads.";
  }
  const file = new File([blob], filename, { type: blob.type });
  const canShare = !!navigator.canShare?.({ files: [file] });
  const result = canShare ? await share(file) : "blocked";
  if (result === "shared") return "Done.";
  if (result === "cancelled") return "Not saved.";
  showDialog(file, canShare);
  return "";
}
