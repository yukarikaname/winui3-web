/** Theme switching, matching ThemeHelper: RequestedTheme changes are not animated globally. */

export function setGalleryTheme(value: "Default" | "Light" | "Dark") {
  const root = document.documentElement;
  const next = value === "Default" ? "" : value.toLowerCase();
  if (next) root.dataset.theme = next;
  else delete root.dataset.theme;
}
