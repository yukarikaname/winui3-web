/**
 * `<winui-material kind="mica | mica-alt | acrylic | acrylic-window">`.
 *
 * The element exists so the material can be named the way WinUI names it; the painting is
 * src/materials.css, which keys off the classes this element sets on its host. No shadow root:
 * the content sits in the material, not inside a template, and the ::before layer is the
 * backdrop the CSS paints behind it.
 */
const KINDS = ["mica", "mica-alt", "acrylic", "acrylic-window"] as const;
const GRAINED = new Set<string>(["acrylic", "acrylic-window"]);

export class WinUIMaterial extends HTMLElement {
  static get observedAttributes(): string[] {
    return ["kind"];
  }

  connectedCallback() {
    this.apply();
  }

  attributeChangedCallback() {
    this.apply();
  }

  private apply() {
    const kind = this.getAttribute("kind") ?? "mica";
    for (const name of KINDS) {
      this.classList.toggle("winui-" + name, name === kind);
    }
    this.classList.add("winui-material");
    this.classList.toggle("winui-material--grain", GRAINED.has(kind));
  }
}

if (!customElements.get("winui-material")) {
  customElements.define("winui-material", WinUIMaterial);
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-material": WinUIMaterial;
  }
}
