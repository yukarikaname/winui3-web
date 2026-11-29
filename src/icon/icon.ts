import { css, html, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";

interface Entry {
  code: string;
  name: string;
  file: string;
}

const manifests = new Map<string, Promise<Entry[]>>();
const files = new Map<string, Promise<string>>();

function loadManifest(base: string): Promise<Entry[]> {
  let pending = manifests.get(base);
  if (!pending) {
    pending = fetch(base.replace(/\/$/, "") + "/manifest.json").then((response) =>
      response.ok ? (response.json() as Promise<Entry[]>) : [],
    );
    manifests.set(base, pending);
  }
  return pending;
}

function loadFile(url: string): Promise<string> {
  let pending = files.get(url);
  if (!pending) {
    pending = fetch(url).then((response) => (response.ok ? response.text() : ""));
    files.set(url, pending);
  }
  return pending;
}

/**
 * `winui-icon`: one glyph at the size the control asks for.
 *
 * Without a `set` it draws the library's own Fluent table, so <winui-icon name="home"> works
 * like <md-icon>. A `set` names a generated folder whose `manifest.json` maps a glyph from a
 * licensed font — the Gallery's Segoe extraction, for instance — and that drawing is used
 * instead, because mixing two icon languages in one control would show.
 *
 *     python3 tools/iconset.py SegoeIcons.ttf demo/public/iconset
 *     <winui-icon name="GlobalNavButton" set="iconset" size="16"></winui-icon>
 */
@customElement("winui-icon")
export class WinUIIcon extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
        flex: none;
        width: var(--icon-size, 20px);
        height: var(--icon-size, 20px);
        align-items: center;
        justify-content: center;
        color: inherit;
      }
      .icon {
        display: flex;
        width: 100%;
        height: 100%;
      }
    `,
  ];

  @property() name = "";
  @property({ type: Number }) size = 20;
  @property() label = "";
  /** Base URL of a generated icon set; without one the element draws nothing. */
  @property() set = "";

  @state() private markup = "";

  protected override willUpdate(changed: Map<PropertyKey, unknown>) {
    if (changed.has("size")) this.style.setProperty("--icon-size", this.size + "px");
    if (changed.has("name") || changed.has("set")) this.load();
  }

  private async load() {
    this.markup = "";
    if (!this.name) return;
    if (!this.set) {
      this.markup = iconMarkup(this.name);
      return;
    }
    try {
      const entries = await loadManifest(this.set);
      const entry = entries.find((item) => item.name === this.name || item.code === this.name);
      if (!entry) return;
      const base = this.set.replace(/\/$/, "");
      const svg = await loadFile(base + "/" + entry.file.replace(/^\/+/, ""));
      if (svg && this.name === entry.name) this.markup = svg;
    } catch {
      // A missing set draws nothing; there is no second design language to fall back to.
    }
  }

  protected override render() {
    return html`<span
      class="icon"
      role=${this.label ? "img" : "presentation"}
      aria-label=${this.label || nothing}
      aria-hidden=${this.label ? nothing : "true"}
      >${unsafeSVG(this.markup)}</span
    >`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-icon": WinUIIcon;
  }
}
