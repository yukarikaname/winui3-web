/**
 * Theme switching, matching ThemeHelper: only RequestedTheme changes.
 *
 * XAML has no app-wide theme animation; the compositor cross-fades the window when the system
 * theme changes. The View Transitions API gives the page that same compositor fade, and a
 * browser without it still switches instantly.
 */

const DURATION = 250;

export function setGalleryTheme(value: "Default" | "Light" | "Dark") {
  const root = document.documentElement;
  const next = value === "Default" ? "" : value.toLowerCase();
  if ((root.dataset.theme ?? "") === next) return;

  const apply = () => {
    if (next) root.dataset.theme = next;
    else delete root.dataset.theme;
  };

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    apply();
    return;
  }
  const doc = document as Document & {
    startViewTransition?: (callback: () => void) => { finished: Promise<void> };
  };
  if (doc.startViewTransition) doc.startViewTransition(apply);
  else apply();
}

/** The cross-fade length; view-transition pseudo-elements take their timing from here. */
export const THEME_TRANSITION_MS = DURATION;
