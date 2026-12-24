import { PROFILES, getProfile } from "./presets.js";
import { render } from "./pipeline.js";

const PREVIEW_MAX_DIM = 1400;
const EXPORT_MAX_DIM = 4096;
const SLIDER_IDS = ["strength", "grain", "glow", "chromaticAberration", "lightLeaks", "age"];

const uploadSection = document.getElementById("uploadSection");
const editorSection = document.getElementById("editorSection");
const dropzone = document.getElementById("dropzone");
const fileInput = document.getElementById("fileInput");

const compareStage = document.getElementById("compareStage");
const beforeCanvas = document.getElementById("beforeCanvas");
const afterCanvas = document.getElementById("afterCanvas");
const compareRange = document.getElementById("compareRange");

const saveBtn = document.getElementById("saveBtn");
const resetBtn = document.getElementById("resetBtn");
const newPhotoBtn = document.getElementById("newPhotoBtn");
const saveNote = document.getElementById("saveNote");

const state = {
  bitmap: null,
  sourceWorkCanvas: null,
  profileId: PROFILES[0].id
};

let rafId = null;
function scheduleRender() {
  if (rafId !== null) return;
  rafId = requestAnimationFrame(() => {
    rafId = null;
    doRender();
  });
}

function doRender() {
  if (!state.sourceWorkCanvas) return;
  render(state.sourceWorkCanvas, afterCanvas, currentSettings());
}

function currentSettings() {
  return {
    profile: getProfile(state.profileId),
    strength: Number(document.getElementById("strength").value),
    grain: Number(document.getElementById("grain").value),
    glow: Number(document.getElementById("glow").value),
    chromaticAberration: Number(document.getElementById("chromaticAberration").value),
    lightLeaks: Number(document.getElementById("lightLeaks").value),
    age: Number(document.getElementById("age").value)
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
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });

  if (state.bitmap && typeof state.bitmap.close === "function") state.bitmap.close();
  state.bitmap = bitmap;
  state.sourceWorkCanvas = fitCanvas(bitmap, PREVIEW_MAX_DIM);

  const { width, height } = state.sourceWorkCanvas;
  beforeCanvas.width = width;
  beforeCanvas.height = height;
  beforeCanvas.getContext("2d").drawImage(state.sourceWorkCanvas, 0, 0);
  compareStage.style.aspectRatio = `${width} / ${height}`;
  setSplit(0.5);

  uploadSection.hidden = true;
  editorSection.hidden = false;
  saveNote.textContent = "";
  scheduleRender();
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
  scheduleRender();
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
      scheduleRender();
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
    document.getElementById("strength").value = "70";
    for (const id of SLIDER_IDS) {
      if (id === "strength") continue;
      document.getElementById(id).value = "0";
    }
    syncSliderOutputs();
    scheduleRender();
  });

  newPhotoBtn.addEventListener("click", () => {
    if (state.bitmap && typeof state.bitmap.close === "function") state.bitmap.close();
    state.bitmap = null;
    state.sourceWorkCanvas = null;
    fileInput.value = "";
    editorSection.hidden = true;
    uploadSection.hidden = false;
    saveNote.textContent = "";
  });
}

buildProfilePickers();
syncSliderOutputs();
wireSliders();
wireUpload();
wireCompareDrag();
wireActions();
