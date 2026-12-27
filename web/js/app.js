import { PROFILES, getProfile, ERAS, DEFAULT_ERA_INDEX, getEra } from "./presets.js";
import { decodePhoto, EXPORT_MAX_PIXELS, fitCanvasToPixelBudget, fitSize } from "./canvas.js";
import { deliverPhoto, NOT_SAVED } from "./deliverPhoto.js";
import { canPaste, pastePhoto, takeSharedPhoto } from "./incomingPhoto.js";
import { createLevelsControl } from "./levels.js";
import { createLoupe } from "./loupe.js";
import { canRenderLive, renderExport, renderPreview } from "./renderer.js";
import { countUsage, startUsageCounts } from "./usage.js";

// Editing uses a small copy so each change shows quickly. Save renders again
// from the original file at full size (see exportPhoto.js).
const PREVIEW_MAX_PIXELS = 300_000; // ~0.3MP
const SLIDER_IDS = ["strength", "saturation", "softness", "glow", "chromaticAberration", "lightLeaks"];

const uploadSection = document.getElementById("uploadSection");
const editorSection = document.getElementById("editorSection");
const dropzone = document.getElementById("dropzone");
const fileInput = document.getElementById("fileInput");
const pasteBtn = document.getElementById("pasteBtn");
const uploadError = document.getElementById("uploadError");

const photoPane = document.getElementById("photoPane");
const holdHint = document.getElementById("holdHint");
const compareStage = document.getElementById("compareStage");
const beforeCanvas = document.getElementById("beforeCanvas");
const afterCanvas = document.getElementById("afterCanvas");
const compareRange = document.getElementById("compareRange");

const saveBtn = document.getElementById("saveBtn");
const resetBtn = document.getElementById("resetBtn");
const newPhotoBtn = document.getElementById("newPhotoBtn");
const saveNote = document.getElementById("saveNote");

const brandTabs = document.getElementById("brandTabs");
const profileRows = document.getElementById("profileRows");
const currentTagline = document.getElementById("currentTagline");
const currentLook = document.getElementById("currentLook");

const eraSlider = document.getElementById("era");
const eraTicks = document.getElementById("eraTicks");

const levelsControl = createLevelsControl(document.getElementById("levels"), updatePreview);

const DEFAULT_SLIDERS = { strength: 100, saturation: 0, softness: 0, glow: 0, chromaticAberration: 0, lightLeaks: 0 };

const state = {
  file: null,
  sourcePreview: null,
  fullSize: null,
  profileId: PROFILES[0].id,
  eraId: ERAS[DEFAULT_ERA_INDEX].id,
  dyeShiftStrength: ERAS[DEFAULT_ERA_INDEX].dyeShiftStrength
};

// One render at a time. Changes made meanwhile are merged into a single
// follow-up render with the newest settings.
let rendering = false;
let renderAgain = false;
let nextIsLive = false;

// `live` is for updates while a slider is still moving. Always follow them with a
// normal update on release, which is exact and full preview size.
async function updatePreview(live = false) {
  if (live && !canRenderLive()) return;
  nextIsLive = live;
  renderAgain = true;
  if (rendering) return;
  rendering = true;
  try {
    while (renderAgain && state.sourcePreview) {
      renderAgain = false;
      const source = state.sourcePreview;
      const isLive = nextIsLive;
      const start = performance.now();
      const image = await renderPreview(source, currentSettings(), isLive);
      if (source === state.sourcePreview) {
        afterCanvas.width = image.width;
        afterCanvas.height = image.height;
        afterCanvas.getContext("2d").drawImage(image, 0, 0);
        if (isLive) showSpeed(performance.now() - start);
      }
      image.close?.();
      // No point in drawing more often than the screen refreshes.
      if (isLive) await new Promise(requestAnimationFrame);
    }
  } finally {
    rendering = false;
  }
}

// Open the app with ?speed at the end of the address to see live update times.
const speedTimes = new URLSearchParams(location.search).has("speed") ? [] : null;
function showSpeed(ms) {
  if (!speedTimes) return;
  speedTimes.push(ms);
  if (speedTimes.length > 30) speedTimes.shift();
  const average = speedTimes.reduce((sum, t) => sum + t, 0) / speedTimes.length;
  holdHint.hidden = false;
  holdHint.textContent = `${average.toFixed(0)} ms per update, slowest ${Math.max(...speedTimes).toFixed(0)}`;
}

function currentSettings() {
  return {
    profile: getProfile(state.profileId),
    dyeShiftStrength: state.dyeShiftStrength,
    age: getEra(state.eraId).age,
    strength: Number(document.getElementById("strength").value),
    saturation: Number(document.getElementById("saturation").value),
    levels: levelsControl.get(),
    softness: Number(document.getElementById("softness").value),
    glow: Number(document.getElementById("glow").value),
    chromaticAberration: Number(document.getElementById("chromaticAberration").value),
    lightLeaks: Number(document.getElementById("lightLeaks").value)
  };
}

async function loadFile(file) {
  if (!file) return;
  uploadError.textContent = "";

  let bitmap;
  try {
    bitmap = await decodePhoto(file);
  } catch (err) {
    uploadError.textContent = "Couldn't open that photo. If it's a HEIC file, save it as a JPEG and try again.";
    countUsage("Could not open", { problem: file.type || "unknown type" });
    return;
  }

  state.file = file;
  triedLooks.clear();
  state.sourcePreview = fitCanvasToPixelBudget(bitmap, PREVIEW_MAX_PIXELS);
  state.fullSize = fitSize(bitmap, EXPORT_MAX_PIXELS);
  bitmap.close();

  const { width, height } = state.sourcePreview;
  beforeCanvas.width = width;
  beforeCanvas.height = height;
  beforeCanvas.getContext("2d").drawImage(state.sourcePreview, 0, 0);
  photoPane.style.setProperty("--aspect", String(width / height));
  setSplit(0.5);

  uploadSection.hidden = true;
  editorSection.hidden = false;
  document.body.classList.add("editing");
  scrollTo(0, 0);
  saveNote.textContent = "";
  updatePreview();
}

function buildProfilePickers() {
  for (const brand of new Set(PROFILES.map((p) => p.brand))) {
    const tab = document.createElement("button");
    tab.type = "button";
    tab.className = "brand-tab";
    tab.dataset.brand = brand;
    tab.textContent = brand;
    tab.addEventListener("click", () => showBrand(brand));
    brandTabs.appendChild(tab);

    // One row per brand: its colour looks first, then its black and white.
    const row = document.createElement("div");
    row.className = "profile-row";
    row.dataset.brand = brand;
    const inBrand = PROFILES.filter((p) => p.brand === brand);
    for (const profile of [...inBrand.filter((p) => !p.monochrome), ...inBrand.filter((p) => p.monochrome)]) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "profile-btn";
      btn.dataset.id = profile.id;
      btn.textContent = profile.name;
      btn.title = profile.tagline;
      btn.addEventListener("click", () => {
        selectProfile(profile.id);
        countTriedLook(profile);
      });
      row.appendChild(btn);
    }
    profileRows.appendChild(row);
  }
  selectProfile(PROFILES[0].id);
}

// A look counts as tried once per photo, after it has been kept for 3 seconds.
const triedLooks = new Set();
let triedTimer = null;
function countTriedLook(profile) {
  clearTimeout(triedTimer);
  triedTimer = setTimeout(() => {
    if (!state.file || state.profileId !== profile.id || triedLooks.has(profile.id)) return;
    triedLooks.add(profile.id);
    countUsage("Tried", { look: profile.name });
  }, 3000);
}

function settingsForCount(settings) {
  return {
    strength: settings.strength,
    saturation: settings.saturation,
    softness: settings.softness,
    glow: settings.glow,
    aberration: settings.chromaticAberration,
    leaks: settings.lightLeaks,
    darks: Math.round(settings.levels.dark),
    mids: Math.round(settings.levels.mid * 100),
    highs: Math.round(settings.levels.high),
    era: getEra(state.eraId).name.replace("'", "")
  };
}

function showBrand(brand) {
  for (const tab of brandTabs.children) {
    const active = tab.dataset.brand === brand;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-pressed", String(active));
  }
  for (const row of profileRows.children) row.hidden = row.dataset.brand !== brand;
}

function selectProfile(id) {
  const profile = getProfile(id);
  state.profileId = profile.id;
  currentLook.textContent = profile.name;
  currentTagline.textContent = profile.tagline;
  showBrand(profile.brand);
  document.getElementById("saturation").disabled = !!profile.monochrome;
  document.querySelectorAll(".profile-btn").forEach((btn) => {
    const active = btn.dataset.id === id;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-pressed", String(active));
  });
  updatePreview();
}

function buildEraTicks() {
  for (const era of ERAS) {
    const span = document.createElement("span");
    span.textContent = era.name;
    span.title = era.tagline;
    eraTicks.appendChild(span);
  }
}

function applyEraByIndex(index) {
  const era = ERAS[index];
  if (!era) return;
  state.eraId = era.id;
  state.dyeShiftStrength = era.dyeShiftStrength;
  eraSlider.setAttribute("aria-valuetext", era.name);
  eraTicks.querySelectorAll("span").forEach((tick, i) => {
    tick.classList.toggle("active", i === index);
  });
}

function wireEraSlider() {
  eraSlider.addEventListener("input", () => {
    applyEraByIndex(Number(eraSlider.value));
    updatePreview(true);
  });
  eraSlider.addEventListener("change", () => updatePreview());
}

function setSplit(fraction) {
  const clamped = Math.min(1, Math.max(0, fraction));
  compareStage.style.setProperty("--split", `${(clamped * 100).toFixed(2)}%`);
  compareRange.value = String(Math.round(clamped * 100));
}

function updateSplitFromPointer(e) {
  const rect = compareStage.getBoundingClientRect();
  if (rect.width === 0) return;
  setSplit((e.clientX - rect.left) / rect.width);
}

const HOLD_MS = 280;
const HOLD_SLOP_PX = 8;

const loupe = createLoupe({
  canvas: document.getElementById("loupe"),
  stage: compareStage,
  before: beforeCanvas,
  after: afterCanvas,
  getPhoto: () => ({
    file: state.file,
    preview: state.sourcePreview,
    fullSize: state.fullSize,
    split: Number(compareRange.value) / 100,
    settings: currentSettings()
  })
});

// On the photo: drag or tap moves the before/after line, hold opens the loupe.
function wirePhotoGestures() {
  compareStage.addEventListener("contextmenu", (e) => e.preventDefault());
  compareStage.addEventListener("pointerdown", (down) => {
    if (!down.isPrimary || down.button !== 0) return;
    compareStage.setPointerCapture(down.pointerId);
    let mode = "waiting";
    const timer = setTimeout(() => {
      mode = "loupe";
      holdHint.hidden = true;
      loupe.show(down.clientX, down.clientY);
    }, HOLD_MS);

    const onMove = (e) => {
      if (mode === "waiting" && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) > HOLD_SLOP_PX) {
        clearTimeout(timer);
        mode = "split";
      }
      if (mode === "split") updateSplitFromPointer(e);
      if (mode === "loupe") loupe.move(e.clientX, e.clientY);
    };
    const onEnd = (e) => {
      clearTimeout(timer);
      if (mode === "loupe") loupe.hide();
      else if (mode === "waiting" && e.type === "pointerup") updateSplitFromPointer(e);
      compareStage.removeEventListener("pointermove", onMove);
      compareStage.removeEventListener("pointerup", onEnd);
      compareStage.removeEventListener("pointercancel", onEnd);
    };
    compareStage.addEventListener("pointermove", onMove);
    compareStage.addEventListener("pointerup", onEnd);
    compareStage.addEventListener("pointercancel", onEnd);
  });
  compareRange.addEventListener("input", () => setSplit(Number(compareRange.value) / 100));
}

function syncSliderOutputs() {
  for (const id of SLIDER_IDS) {
    document.getElementById(`${id}Val`).textContent = document.getElementById(id).value;
  }
}

function wireSliders() {
  // "input" fires continuously while dragging, "change" once on release. Live
  // updates must stay in the worker: any rendering on this thread makes the
  // slider itself stick.
  for (const id of SLIDER_IDS) {
    const input = document.getElementById(id);
    const output = document.getElementById(`${id}Val`);
    input.addEventListener("input", () => {
      output.textContent = input.value;
      updatePreview(true);
    });
    input.addEventListener("change", () => updatePreview());
  }
}

function wireUpload() {
  fileInput.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (file) loadFile(file);
  });
  dropzone.addEventListener("dragover", (e) => e.preventDefault());
  dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file) loadFile(file);
  });

  pasteBtn.hidden = !canPaste;
  pasteBtn.addEventListener("click", async () => {
    uploadError.textContent = "";
    try {
      const photo = await pastePhoto();
      if (photo) await loadFile(photo);
      else uploadError.textContent = "No photo to paste. In your photos app, tap Share, then Copy Photo.";
    } catch (err) {
      console.warn("Paste did not go through.", err);
      uploadError.textContent = "Nothing was pasted. Copy a photo first, then allow the paste when asked.";
    }
  });
}

async function openSharedPhoto() {
  try {
    const photo = await takeSharedPhoto();
    if (photo) await loadFile(photo);
  } catch (err) {
    console.warn("Could not open the shared photo.", err);
    uploadError.textContent = "Couldn't open the shared photo. Please choose it here instead.";
  }
}

function wireActions() {
  saveBtn.addEventListener("click", async () => {
    if (!state.file) return;
    saveBtn.disabled = true;
    saveNote.textContent = "Saving full-size photo…";
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const settings = currentSettings();
    const counted = { look: settings.profile.name, settings: settingsForCount(settings) };
    const filename = `silverfade-${state.profileId}-${stamp}.jpg`;
    try {
      const blob = await renderExport(state.file, settings);
      const message = await deliverPhoto(blob, filename);
      saveNote.textContent = message;
      if (message !== NOT_SAVED) countUsage("Saved", counted);
    } catch (err) {
      console.error(err);
      saveNote.textContent = "Could not save photo - please try again.";
      countUsage("Save failed", { ...counted, problem: err.name || "Error" });
    } finally {
      saveBtn.disabled = false;
    }
  });

  resetBtn.addEventListener("click", () => {
    for (const id of SLIDER_IDS) {
      document.getElementById(id).value = String(DEFAULT_SLIDERS[id]);
    }
    levelsControl.reset();
    eraSlider.value = String(DEFAULT_ERA_INDEX);
    applyEraByIndex(DEFAULT_ERA_INDEX);
    syncSliderOutputs();
    selectProfile(PROFILES[0].id); // also re-renders and shows its tab
    // After the tab is visible: hidden rows ignore scrollLeft.
    for (const row of profileRows.children) row.scrollLeft = 0;
  });

  newPhotoBtn.addEventListener("click", () => {
    state.file = null;
    state.sourcePreview = null;
    loupe.release();
    document.body.classList.remove("editing");
    fileInput.value = "";
    uploadError.textContent = "";
    editorSection.hidden = true;
    uploadSection.hidden = false;
    saveNote.textContent = "";
  });
}

buildProfilePickers();
buildEraTicks();
applyEraByIndex(DEFAULT_ERA_INDEX);
syncSliderOutputs();
wireSliders();
wireEraSlider();
wireUpload();
wirePhotoGestures();
wireActions();
openSharedPhoto();
startUsageCounts();

// Offline support. Off on localhost, so development always loads fresh files.
// Browsers only offer it on https, so it is also absent on the Wi-Fi address.
if ("serviceWorker" in navigator && location.hostname !== "localhost") {
  navigator.serviceWorker.register("sw.js").catch((err) => console.warn("Offline support unavailable.", err));
}
