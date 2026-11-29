/** Theme switching uses WinUI's default BrushTransition duration (150ms). */

const DURATION = 200;

export function setGalleryTheme(value: "Default" | "Light" | "Dark") {
  const root = document.documentElement;
  const window_ = document.querySelector(".window");
  const next = value === "Default" ? "" : value.toLowerCase();
  if ((root.dataset.theme ?? "") === next) return;

  window_?.classList.add("theme-animating");
  if (next) root.dataset.theme = next;
  else delete root.dataset.theme;
  setTimeout(() => window_?.classList.remove("theme-animating"), DURATION);
}
