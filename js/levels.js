// Levels control: one tone bar with three arrows for darks, mids and highs.
// Positions are 0-100 along the bar. `mid` is stored as a fraction of the gap
// between dark and high, so moving an outer arrow keeps the mid tone balance.

export const DEFAULT_LEVELS = { dark: 0, mid: 0.5, high: 100 };

const MIN_GAP = 20;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

export function createLevelsControl(root, onRelease) {
  const bar = root.querySelector(".levels-bar");
  const handles = Object.fromEntries(
    ["dark", "mid", "high"].map((name) => [name, root.querySelector(`[data-level="${name}"]`)])
  );
  const readouts = Object.fromEntries(
    ["dark", "mid", "high"].map((name) => [name, root.querySelector(`[data-readout="${name}"]`)])
  );
  let levels = { ...DEFAULT_LEVELS };

  const position = (name) =>
    name === "mid" ? levels.dark + levels.mid * (levels.high - levels.dark) : levels[name];

  function show() {
    for (const [name, handle] of Object.entries(handles)) {
      const value = Math.round(position(name));
      handle.style.left = `${position(name)}%`;
      handle.setAttribute("aria-valuenow", String(value));
      readouts[name].textContent = String(value);
    }
  }

  function move(name, to) {
    if (name === "dark") levels.dark = clamp(to, 0, levels.high - MIN_GAP);
    if (name === "high") levels.high = clamp(to, levels.dark + MIN_GAP, 100);
    if (name === "mid") levels.mid = clamp((to - levels.dark) / (levels.high - levels.dark), 0.1, 0.9);
    show();
  }

  // Dragging is relative to where the finger lands, so a touch near an arrow
  // never makes it jump. If the page scrolls instead, the change is undone.
  root.querySelector(".levels-touch").addEventListener("pointerdown", (down) => {
    if (!down.isPrimary) return;
    const area = down.currentTarget;
    const { left, width } = bar.getBoundingClientRect();
    const at = ((down.clientX - left) / width) * 100;
    const name = Object.keys(handles).reduce((a, b) =>
      Math.abs(position(b) - at) < Math.abs(position(a) - at) ? b : a
    );
    const from = position(name);
    const before = { ...levels };
    area.setPointerCapture(down.pointerId);
    handles[name].classList.add("active");

    const onMove = (e) => move(name, from + ((e.clientX - down.clientX) / width) * 100);
    const stop = (e) => {
      area.removeEventListener("pointermove", onMove);
      area.removeEventListener("pointerup", stop);
      area.removeEventListener("pointercancel", stop);
      handles[name].classList.remove("active");
      if (e.type === "pointercancel") {
        levels = before;
        show();
      } else if (position(name) !== from) {
        onRelease();
      }
    };
    area.addEventListener("pointermove", onMove);
    area.addEventListener("pointerup", stop);
    area.addEventListener("pointercancel", stop);
  });

  for (const [name, handle] of Object.entries(handles)) {
    handle.addEventListener("keydown", (e) => {
      const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key];
      if (!step) return;
      e.preventDefault();
      move(name, position(name) + step);
      onRelease();
    });
  }

  show();
  return {
    get: () => ({ ...levels }),
    reset() {
      levels = { ...DEFAULT_LEVELS };
      show();
    }
  };
}
