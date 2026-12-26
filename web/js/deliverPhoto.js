// Hands a finished photo to the user. Web pages can't write to Photos directly,
// so phones get the share sheet ("Save Image") or, on plain http where sharing
// is unavailable, the photo itself to touch and hold. Computers download it.

const isPhone = matchMedia("(hover: none) and (pointer: coarse)").matches;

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
  if (!isPhone) {
    download(blob, filename);
    return "Saved to your downloads.";
  }
  const file = new File([blob], filename, { type: blob.type });
  const canShare = !!navigator.canShare?.({ files: [file] });
  const result = canShare ? await share(file) : "blocked";
  if (result === "shared") return "Done.";
  if (result === "cancelled") return "Not saved.";
  showDialog(file, canShare);
  return "";
}
