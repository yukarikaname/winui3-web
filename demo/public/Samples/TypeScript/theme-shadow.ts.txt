import { shadowColors, shadowRamp } from "./shadow-values.generated.js";

type Slider = HTMLElement & { value: number };

function rounded(value: number) {
  return Number(value.toFixed(3));
}

/** CSS interpolation of the published Fluent ramp; not a claim to reproduce ProjectedShadow. */
export function themeShadowAt(depth: number, dark: boolean) {
  const z = Math.max(0, Math.min(64, depth));
  let lower: { z: number; blur: number; y: number } = { z: 0, blur: 2, y: 0 };
  let upper: { z: number; blur: number; y: number } = shadowRamp[0];
  for (const entry of shadowRamp) {
    if (entry.z > z) {
      upper = entry;
      break;
    }
    lower = entry;
    upper = entry;
  }
  const fraction = upper.z === lower.z ? 0 : (z - lower.z) / (upper.z - lower.z);
  const blur = rounded(lower.blur + (upper.blur - lower.blur) * fraction);
  const y = rounded(lower.y + (upper.y - lower.y) * fraction);
  const colors = dark ? shadowColors.dark : shadowColors.light;
  return `${colors.ambient} 0 0 ${blur}px, ${colors.key} 0 ${y}px ${rounded(z)}px`;
}

/** ThemeShadowPage.xaml.cs: Receivers on load and live Vector3 Z translation. */
export function bindThemeShadow(names: Map<string, HTMLElement>) {
  const caster = names.get("ShadowRect");
  const receiver = names.get("ShadowCastGrid");
  const slider = names.get("TranslationSliderInApp") as Slider | undefined;
  if (!caster || !receiver || !slider) return;
  receiver.dataset.shadowReceivers = "shadow";
  const media = matchMedia("(prefers-color-scheme: dark)");
  let mounted = false;
  const update = () => {
    if (caster.isConnected) mounted = true;
    else if (mounted) {
      observer.disconnect();
      media.removeEventListener("change", update);
      return;
    }
    const chosen = document.documentElement.dataset.theme;
    const dark = chosen === "dark" || (chosen !== "light" && media.matches);
    const depth = Number.isFinite(slider.value) ? slider.value : 32;
    caster.dataset.translationZ = String(depth);
    caster.style.transform = `translateZ(${depth}px)`;
    caster.style.boxShadow = themeShadowAt(depth, dark);
  };
  const observer = new MutationObserver(update);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  media.addEventListener("change", update);
  slider.addEventListener("input", update);
  slider.addEventListener("change", update);
  update();
}
