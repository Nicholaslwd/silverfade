import { PROFILES, getProfile, ERAS, getEra } from "./presets.js";
import { render } from "./pipeline.js";

const DRAFT_MAX_DIM = 640; // used while actively dragging a slider - keeps drag smooth
const PREVIEW_MAX_DIM = 1400; // used for the "settled" preview once a drag ends
const EXPORT_MAX_DIM = 4096;
const SLIDER_IDS = ["strength", "grain", "glow", "chromaticAberration", "lightLeaks"];
const DEFAULT_ERA_INDEX = 0; // '70s - strongest fade, "on by default" philosophy

const uploadSection = document.getElementById("uploadSection");
const editorSection = document.getElementById("editorSection");
const dropzone = document.getElementById("dropzone");
const fileInput = document.getElementById("fileInput");
const uploadError = document.getElementById("uploadError");

const compareStage = document.getElementById("compareStage");
const beforeCanvas = document.getElementById("beforeCanvas");
const afterCanvas = document.getElementById("afterCanvas");
const compareRange = document.getElementById("compareRange");

const saveBtn = document.getElementById("saveBtn");
const resetBtn = document.getElementById("resetBtn");
const newPhotoBtn = document.getElementById("newPhotoBtn");
const saveNote = document.getElementById("saveNote");

const eraSlider = document.getElementById("era");
const eraVal = document.getElementById("eraVal");
const eraTicks = document.getElementById("eraTicks");

const DEFAULT_SLIDERS = { strength: 70, grain: 0, glow: 0, chromaticAberration: 0, lightLeaks: 0 };

const state = {
  bitmap: null,
  sourceDraft: null,
  sourceFull: null,
  profileId: PROFILES[0].id,
  eraId: ERAS[DEFAULT_ERA_INDEX].id,
  grainStyle: ERAS[DEFAULT_ERA_INDEX].grainStyle,
  dyeShiftStrength: ERAS[DEFAULT_ERA_INDEX].dyeShiftStrength
};

let rafId = null;
let pendingFull = false;
function scheduleRender(useFull) {
  pendingFull = pendingFull || useFull;
  if (rafId !== null) return;
  rafId = requestAnimationFrame(() => {
    rafId = null;
    const full = pendingFull;
    pendingFull = false;
    doRender(full);
  });
}

function doRender(useFull) {
  const source = useFull ? state.sourceFull : state.sourceDraft;
  if (!source) return;
  render(source, afterCanvas, currentSettings());
}

function currentSettings() {
  return {
    profile: getProfile(state.profileId),
    grainStyle: state.grainStyle,
    dyeShiftStrength: state.dyeShiftStrength,
    age: getEra(state.eraId).age,
    strength: Number(document.getElementById("strength").value),
    grain: Number(document.getElementById("grain").value),
    glow: Number(document.getElementById("glow").value),
    chromaticAberration: Number(document.getElementById("chromaticAberration").value),
    lightLeaks: Number(document.getElementById("lightLeaks").value)
  };
}

function fitCanvas(source, maxDim) {
  const scale = Math.min(1, maxDim / Math.max(source.width, source.height));
  const w = Math.max(1, Math.round(source.width * scale));
  const h = Math.max(1, Math.round(source.height * scale));
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  c.getContext("2d").drawImage(source, 0, 0, w, h);
  return c;
}

async function loadFile(file) {
  if (!file || !file.type.startsWith("image/")) return;
  uploadError.textContent = "";

  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch (err) {
    uploadError.textContent = "Couldn't open that photo - try a different one.";
    return;
  }

  if (state.bitmap && typeof state.bitmap.close === "function") state.bitmap.close();
  state.bitmap = bitmap;
  state.sourceFull = fitCanvas(bitmap, PREVIEW_MAX_DIM);
  state.sourceDraft = fitCanvas(bitmap, DRAFT_MAX_DIM);

  const { width, height } = state.sourceFull;
  beforeCanvas.width = width;
  beforeCanvas.height = height;
  beforeCanvas.getContext("2d").drawImage(state.sourceFull, 0, 0);
  compareStage.style.aspectRatio = `${width} / ${height}`;
  setSplit(0.5);

  uploadSection.hidden = true;
  editorSection.hidden = false;
  saveNote.textContent = "";
  scheduleRender(true);
}

function buildProfilePickers() {
  const rows = {
    "silver-film": document.querySelector('[data-brand="silver-film"]'),
    ficoh: document.querySelector('[data-brand="ficoh"]')
  };
  for (const profile of PROFILES) {
    const slug = profile.brand.toLowerCase().replace(/\s+/g, "-");
    const row = rows[slug];
    if (!row) continue;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "profile-btn";
    btn.dataset.id = profile.id;
    btn.innerHTML = `<span class="profile-name">${profile.name}</span><span class="profile-tagline">${profile.tagline}</span>`;
    btn.addEventListener("click", () => selectProfile(profile.id));
    row.appendChild(btn);
  }
  selectProfile(PROFILES[0].id);
}

function selectProfile(id) {
  state.profileId = id;
  document.querySelectorAll(".profile-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.id === id);
  });
  scheduleRender(true);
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
  state.grainStyle = era.grainStyle;
  state.dyeShiftStrength = era.dyeShiftStrength;
  eraVal.textContent = era.name;
  eraTicks.querySelectorAll("span").forEach((tick, i) => {
    tick.classList.toggle("active", i === index);
  });
}

function wireEraSlider() {
  eraSlider.addEventListener("input", () => {
    applyEraByIndex(Number(eraSlider.value));
    scheduleRender(false); // low-res while actively dragging, kept smooth
  });
  eraSlider.addEventListener("change", () => {
    scheduleRender(true); // one sharp full-res render once the drag ends
  });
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

function wireCompareDrag() {
  compareStage.addEventListener("pointerdown", (e) => {
    compareStage.setPointerCapture(e.pointerId);
    updateSplitFromPointer(e);
    compareStage.addEventListener("pointermove", updateSplitFromPointer);
    compareStage.addEventListener(
      "pointerup",
      () => compareStage.removeEventListener("pointermove", updateSplitFromPointer),
      { once: true }
    );
  });
  compareRange.addEventListener("input", () => setSplit(Number(compareRange.value) / 100));
}

function syncSliderOutputs() {
  for (const id of SLIDER_IDS) {
    document.getElementById(`${id}Val`).textContent = document.getElementById(id).value;
  }
}

function wireSliders() {
  for (const id of SLIDER_IDS) {
    const input = document.getElementById(id);
    const output = document.getElementById(`${id}Val`);
    input.addEventListener("input", () => {
      output.textContent = input.value;
      scheduleRender(false); // low-res while actively dragging, kept smooth
    });
    input.addEventListener("change", () => {
      scheduleRender(true); // one sharp full-res render once the drag ends
    });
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
}

function wireActions() {
  saveBtn.addEventListener("click", async () => {
    if (!state.bitmap) return;
    saveBtn.disabled = true;
    saveNote.textContent = "Rendering full-resolution photo…";
    await new Promise((resolve) => setTimeout(resolve, 0));

    const fullSource = fitCanvas(state.bitmap, EXPORT_MAX_DIM);
    const outputCanvas = document.createElement("canvas");
    render(fullSource, outputCanvas, currentSettings());

    outputCanvas.toBlob(
      (blob) => {
        saveBtn.disabled = false;
        if (!blob) {
          saveNote.textContent = "Could not save photo - please try again.";
          return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        const stamp = new Date().toISOString().replace(/[:.]/g, "-");
        a.href = url;
        a.download = `silverfade-${state.profileId}-${stamp}.jpg`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        saveNote.textContent = "Saved to your downloads.";
      },
      "image/jpeg",
      0.92
    );
  });

  resetBtn.addEventListener("click", () => {
    for (const id of SLIDER_IDS) {
      document.getElementById(id).value = String(DEFAULT_SLIDERS[id]);
    }
    eraSlider.value = String(DEFAULT_ERA_INDEX);
    applyEraByIndex(DEFAULT_ERA_INDEX);
    syncSliderOutputs();
    selectProfile(PROFILES[0].id); // also schedules a full-res render
  });

  newPhotoBtn.addEventListener("click", () => {
    if (state.bitmap && typeof state.bitmap.close === "function") state.bitmap.close();
    state.bitmap = null;
    state.sourceDraft = null;
    state.sourceFull = null;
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
wireCompareDrag();
wireActions();
