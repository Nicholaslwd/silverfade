// Anonymous usage counts, sent to a Google Sheet (see counter/Code.gs). Each one
// holds only what countUsage() lists: never photos, file names or locations.
// Leave COUNTER_URL empty to switch counting off for everyone.

import { isAndroid, isIOS } from "./platform.js";

const COUNTER_URL =
  "https://script.google.com/macros/s/AKfycbxKtwnG93IoZFNz3orMSYIFEVI17PdZcv0ML8fxKjG7WvypBDGPwUzTMijX_sK2ILUFGg/exec";
const OFF_KEY = "usage-off";
const DEVICE_KEY = "usage-device";
const COUNTRY_KEY = "usage-country";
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

// Newer zone names that browsers do not list under a country yet.
const RENAMED_ZONES = {
  "Africa/Asmara": "ER", "America/Argentina/Buenos_Aires": "AR", "America/Argentina/Catamarca": "AR",
  "America/Argentina/Cordoba": "AR", "America/Argentina/Jujuy": "AR", "America/Argentina/Mendoza": "AR",
  "America/Atikokan": "CA", "America/Indiana/Indianapolis": "US", "America/Kentucky/Louisville": "US",
  "America/Nuuk": "GL", "Asia/Ho_Chi_Minh": "VN", "Asia/Kathmandu": "NP", "Asia/Kolkata": "IN",
  "Asia/Yangon": "MM", "Atlantic/Faroe": "FO", "Europe/Kyiv": "UA", "Pacific/Chuuk": "FM",
  "Pacific/Kanton": "KI", "Pacific/Pohnpei": "FM"
};

// "Asia/Singapore" -> "Singapore". Uses the phone's time zone setting, never its
// location, and only the country is sent. Empty if the browser can't tell.
export function countryFor(timeZone) {
  try {
    const names = new Intl.DisplayNames("en", { type: "region" });
    if (RENAMED_ZONES[timeZone]) return names.of(RENAMED_ZONES[timeZone]);
    const letters = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"];
    for (const code of letters.flatMap((a) => letters.map((b) => a + b))) {
      const region = new Intl.Locale(`und-${code}`);
      const zones = region.getTimeZones?.() ?? region.timeZones;
      const name = zones?.includes(timeZone) ? names.of(code) : code;
      if (name !== code) return name; // unnamed codes are withdrawn countries
    }
  } catch {}
  return "";
}

// The search is slow enough to notice on a phone, so its answer is kept.
function currentCountry() {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const [knownZone, known] = (read(COUNTRY_KEY) || "").split("|");
  if (knownZone === zone) return known;
  const country = countryFor(zone);
  write(COUNTRY_KEY, `${zone}|${country}`);
  return country;
}

// event: "Opened", "Tried" (a look), "Saved", "Could not open" or "Save failed".
// settings: numbers and era name for a saved photo. problem: file type or error name.
export function countUsage(event, { look = "", settings = null, problem = "" } = {}) {
  if (!available || read(OFF_KEY)) return;
  const device = deviceCode();
  if (!device) return;
  const body = JSON.stringify({
    event,
    look,
    phone: isIOS ? "iPhone" : isAndroid ? "Android" : "Computer",
    installed: matchMedia("(display-mode: standalone)").matches,
    device,
    country: currentCountry(),
    settings,
    problem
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
    text.textContent = off ? "Anonymous usage counts are off." : "Silverfade anonymously counts use, looks, settings, problems and country.";
    button.textContent = off ? "Turn on" : "Turn off";
  };
  button.addEventListener("click", () => {
    if (read(OFF_KEY)) {
      write(OFF_KEY, null);
    } else {
      write(OFF_KEY, "1");
      write(DEVICE_KEY, null);
      write(COUNTRY_KEY, null);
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
