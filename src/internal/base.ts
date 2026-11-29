import { LitElement, css, type CSSResult } from "lit";

/**
 * The baseline every control starts from: WinUI's body type ramp, its font stack, and the
 * text colour for the current theme. All values are CSS variables so a host can restate them.
 */
export const resetStyles: CSSResult = css`
  :host {
    box-sizing: border-box;
    /* Safari's automatic dark mode darkens elements that declare light only. Every control
       carries both theme token sets, so opt out globally. */
    color-scheme: light dark;
    display: inline-flex;
    align-items: center;
    font-family: var(
      --winui-font-family,
      "Segoe UI Variable Text",
      "Segoe UI",
      system-ui,
      sans-serif
    );
    font-size: var(--winui-text-body, 14px);
    line-height: var(--winui-leading-body, 20px);
    color: var(--winui-text-primary);
    -webkit-font-smoothing: antialiased;
  }
  :host([hidden]) {
    display: none;
  }
  *,
  *::before,
  *::after {
    box-sizing: inherit;
  }
  .icon {
    display: inline-flex;
    flex: none;
    align-items: center;
    justify-content: center;
  }
  /* Directional icons point the other way under FlowDirection=RightToLeft. */
  :host([dir="rtl"]) .flip svg {
    transform: scaleX(-1);
  }
  .icon svg {
    width: 1em;
    height: 1em;
    fill: currentColor;
    display: block;
  }
`;

const themed = new Set<WinUIElement>();
let observer: MutationObserver | null = null;
let media: MediaQueryList | null = null;

function resolvedTheme(): "light" | "dark" {
  const chosen = document.documentElement.dataset.theme;
  if (chosen === "light" || chosen === "dark") return chosen;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function syncAll() {
  for (const element of themed) element.syncAppearance();
}

function watchTheme() {
  if (observer || typeof MutationObserver === "undefined") return;
  observer = new MutationObserver(syncAll);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme", "dir"],
  });
  media = matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", syncAll);
}

/**
 * Every control extends this: Lit plus the WinUI baseline.
 *
 * WebKit has no :host-context(), so the document theme and direction are mirrored onto each
 * element as data-theme/dir. Generated dark rules and the RTL icon flip then select on the
 * host, which every engine supports.
 */
export class WinUIElement extends LitElement {
  static override styles: CSSResult[] = [resetStyles];

  override connectedCallback() {
    super.connectedCallback();
    themed.add(this);
    watchTheme();
    this.syncAppearance();
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    themed.delete(this);
  }

  syncAppearance() {
    this.setAttribute("data-theme", resolvedTheme());
    const rtl = document.documentElement.dir === "rtl";
    this.setAttribute("dir", rtl ? "rtl" : "ltr");
  }
}
