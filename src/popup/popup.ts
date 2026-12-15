import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { animate } from "../motion/motion.js";

/**
 * `winui-popup`: a surface that opens beside what it belongs to.
 *
 * A WinUI Popup has no visual of its own; it places its child and light-dismisses. The entrance
 * is FlyoutBase's: the content starts g_entranceThemeOffset (50, FlyoutBase_partial.cpp) away
 * and fades in, so anything built on a popup -- a teaching tip, a suggestion list -- inherits
 * the same motion.
 */
@customElement("winui-popup")
export class WinUIPopup extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        position: absolute;
        z-index: 40;
        display: block;
      }
      :host([hidden]) {
        display: none;
      }
    `,
  ];

  @property({
    attribute: "child-transitions",
    converter: {
      fromAttribute: (value) => (value ? value.split(/[\s,]+/).filter(Boolean) : []),
    },
  })
  childTransitions: string[] = [];
  @property({ type: Boolean, reflect: true }) override hidden = true;
  /** Light dismiss: a click outside closes the popup. */
  @property({ type: Boolean, attribute: "light-dismiss" }) lightDismiss = true;

  protected override render() {
    return html`<slot></slot>`;
  }

  protected override updated(changed: Map<string, unknown>) {
    if (!changed.has("hidden")) return;
    if (this.hidden || !this.childTransitions.includes("PopupThemeTransition")) return;

    animate(
      this,
      [
        { opacity: "0", transform: "translateY(50px)" },
        { opacity: "1", transform: "translateY(0)" },
      ],
      { duration: 250, easing: "decelerate" },
      "popup",
    );

    if (this.lightDismiss) {
      setTimeout(() => document.addEventListener("pointerdown", this.dismiss, { once: true }), 0);
    }
  }

  override disconnectedCallback() {
    document.removeEventListener("pointerdown", this.dismiss);
    super.disconnectedCallback();
  }

  private dismiss = (event: PointerEvent) => {
    if (!event.composedPath().includes(this)) this.close();
  };

  /** Close and report it, the call a Popup's owner cares about. */
  close() {
    if (this.hidden) return;
    this.hidden = true;
    this.dispatchEvent(new CustomEvent("closed", { bubbles: true, composed: true }));
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-popup": WinUIPopup;
  }
}
