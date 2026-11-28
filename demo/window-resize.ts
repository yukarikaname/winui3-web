/** Window chrome: the demo window resizes like the Gallery's MinWidth/MinHeight window. */

const MIN_WIDTH = 640;
const MIN_HEIGHT = 500;
const MAX_WIDTH = 1600;

export function enableWindowResize() {
  const win = document.querySelector(".window") as HTMLElement | null;
  if (!win) return;
  const handles = ["n", "s", "e", "w", "ne", "nw", "se", "sw"];
  for (const edge of handles) {
    const handle = document.createElement("div");
    handle.className = "resize-handle edge-" + edge;
    handle.dataset.edge = edge;
    win.append(handle);
  }

  let drag: {
    edge: string;
    x: number;
    y: number;
    width: number;
    height: number;
  } | null = null;
  const limit = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

  win.addEventListener("pointerdown", (event) => {
    const handle = (event.target as HTMLElement).closest<HTMLElement>(".resize-handle");
    if (!handle) return;
    event.preventDefault();
    handle.setPointerCapture(event.pointerId);
    const rect = win.getBoundingClientRect();
    drag = {
      edge: handle.dataset.edge ?? "",
      x: event.clientX,
      y: event.clientY,
      width: rect.width,
      height: rect.height,
    };
    win.classList.add("resizing");
  });

  win.addEventListener("pointermove", (event) => {
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    let width = drag.width;
    let height = drag.height;
    if (drag.edge.includes("e")) width += dx;
    if (drag.edge.includes("w")) width -= dx;
    if (drag.edge.includes("s")) height += dy;
    if (drag.edge.includes("n")) height -= dy;
    width = limit(width, MIN_WIDTH, Math.min(MAX_WIDTH, window.innerWidth * 0.94));
    height = limit(height, MIN_HEIGHT, window.innerHeight * 0.9);
    win.style.width = width + "px";
    win.style.height = height + "px";
  });

  const stop = () => {
    if (!drag) return;
    drag = null;
    win.classList.remove("resizing");
  };
  win.addEventListener("pointerup", stop);
  win.addEventListener("pointercancel", stop);

  // WinUI title bars maximize on double click, with the window's resize animation.
  let restored: { width: string; height: string } | null = null;
  document.querySelector("winui-title-bar")?.addEventListener("dblclick", () => {
    if (restored) {
      win.style.width = restored.width;
      win.style.height = restored.height;
      restored = null;
      return;
    }
    restored = { width: win.style.width, height: win.style.height };
    win.style.width = limit(window.innerWidth * 0.94, MIN_WIDTH, MAX_WIDTH) + "px";
    win.style.height = window.innerHeight * 0.9 + "px";
  });
}
