import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { generatedStyles } from "./toggle-button.generated.js";

/**
 * `winui-toggle-button`: a button that stays in its checked state.
 *
 * It shares the button's metrics (`ButtonPadding` 11,5,11,6, a 32px minimum height, 4px
 * corners, `BrushTransition` 0:0:0.083) and adds the checked fill, which
 * ToggleButton_themeresources.xaml aliases to `AccentFillColorDefaultBrush` with
 * `TextOnAccentFillColorPrimary` on top.
 */
@customElement("winui-toggle-button")
export class WinUIToggleButton extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
      }
      button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        position: relative;
        min-width: 40px;
        min-height: 32px;
        padding: 5px 11px 6px;
        border: 1px solid var(--winui-control-stroke-default);
        border-bottom-color: var(--winui-control-stroke-secondary);
        border-radius: 4px;
        background: var(--winui-button-background);
        color: var(--winui-button-foreground);
        font: inherit;
        cursor: default;
        transition:
          background var(--winui-duration-faster) var(--winui-ease-standard),
          color var(--winui-duration-faster) var(--winui-ease-standard),
          border-color var(--winui-duration-faster) var(--winui-ease-standard);
      }
      :host([checked]) button {
        background: var(--winui-accent);
        border-color: transparent;
        color: var(--winui-accent-button-foreground);
      }
      :host([checked]) button:hover {
        background: color-mix(
          in srgb,
          var(--winui-accent) 90%,
          var(--winui-accent-button-foreground) 10%
        );
      }
      :host([checked]) button:active {
        background: color-mix(
          in srgb,
          var(--winui-accent) 80%,
          var(--winui-accent-button-foreground) 20%
        );
      }
      :host([disabled]) button {
        pointer-events: none;
      }
      :host(:focus-visible) button {
        outline: 2px solid var(--winui-text-primary);
        outline-offset: 1px;
      }
      button::after {
        content: "";
        position: absolute;
        inset: 0;
        border-radius: inherit;
        padding: 1px;
        pointer-events: none;
        -webkit-mask:
          linear-gradient(#000 0 0) content-box,
          linear-gradient(#000 0 0);
        -webkit-mask-composite: xor;
        mask-composite: exclude;
      }
    `,
    generatedStyles,
  ];

  @property({ type: Boolean, reflect: true }) checked = false;
  @property({ type: Boolean, reflect: true }) indeterminate = false;
  @property({ type: Boolean, attribute: "three-state", reflect: true }) threeState = false;
  @property({ type: Boolean, reflect: true }) disabled = false;

  protected override render() {
    return html`
      <button
        type="button"
        part="button"
        aria-pressed=${this.indeterminate ? "mixed" : this.checked}
        ?disabled=${this.disabled}
        @click=${this.toggle}
      >
        <slot></slot>
      </button>
    `;
  }

  private toggle() {
    // ToggleButton_Partial.cpp: null -> false, checked -> null when three-state,
    // unchecked -> checked.
    if (this.indeterminate) {
      this.indeterminate = false;
      this.checked = false;
    } else if (this.checked) {
      this.checked = false;
      this.indeterminate = this.threeState;
    } else {
      this.checked = true;
    }
    this.dispatchEvent(
      new CustomEvent("toggled", {
        detail: this.indeterminate ? null : this.checked,
        bubbles: true,
        composed: true,
      }),
    );
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-toggle-button": WinUIToggleButton;
  }
}
