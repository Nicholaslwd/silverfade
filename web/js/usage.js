// Anonymous usage counts, sent to a Google Sheet (see counter/Code.gs). Each one
// holds only what countUsage() lists: never photos, file names or locations.
// Leave COUNTER_URL empty to switch counting off for everyone.

import { isAndroid, isIOS } from "./platform.js";

const COUNTER_URL =
  "https://script.google.com/macros/s/AKfycbxKtwnG93IoZFNz3orMSYIFEVI17PdZcv0ML8fxKjG7WvypBDGPwUzTMijX_sK2ILUFGg/exec";
const OFF_KEY = "usage-off";
const DEVICE_KEY = "usage-device";
const NEW_VISIT_MS = 30 * 60_000;

// Only the published site counts, not testing on localhost or the Wi-Fi address.
const available = COUNTER_URL !== "" && location.hostname.endsWith(".github.io");

// Storage can be blocked, in which case nothing is counted.
function read(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {}
}

// A random code, so repeat visits are not counted as new people.
function deviceCode() {
  if (!read(DEVICE_KEY)) {
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    write(DEVICE_KEY, "d-" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join(""));
  }
  return read(DEVICE_KEY);
}

export function countUsage(event, look = "") {
  if (!available || read(OFF_KEY)) return;
  const device = deviceCode();
  if (!device) return;
  const body = JSON.stringify({
    event,
    look,
    phone: isIOS ? "iPhone" : isAndroid ? "Android" : "Computer",
    installed: matchMedia("(display-mode: standalone)").matches,
    device
  });
  // Failure is fine: offline use simply is not counted.
  fetch(COUNTER_URL, { method: "POST", mode: "no-cors", keepalive: true, body }).catch(() => {});
}

function wireSwitch() {
  const note = document.getElementById("usageNote");
  const text = document.getElementById("usageText");
  const button = document.getElementById("usageSwitch");
  const show = () => {
    const off = read(OFF_KEY);
    text.textContent = off ? "Anonymous usage counts are off." : "Silverfade counts opens and saves anonymously.";
    button.textContent = off ? "Turn on" : "Turn off";
  };
  button.addEventListener("click", () => {
    if (read(OFF_KEY)) {
      write(OFF_KEY, null);
    } else {
      write(OFF_KEY, "1");
      write(DEVICE_KEY, null);
    }
    show();
  });
  show();
  note.hidden = false;
}

export function startUsageCounts() {
  if (!available) return;
  wireSwitch();
  countUsage("Opened");
  // Installed apps stay open in the background, so coming back later counts too.
  let leftAt = Date.now();
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) leftAt = Date.now();
    else if (Date.now() - leftAt > NEW_VISIT_MS) countUsage("Opened");
  });
}
