import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { generatedStyles } from "./repeat-button.generated.js";

/**
 * `winui-repeat-button`: a button that fires again while it is held.
 *
 * The look is the button's (ButtonPadding 11,5,11,6, a 32px minimum height, 4px corners and the
 * 83ms BrushTransition). RepeatButton adds `Delay` and `Interval`; those defaults live in the
 * generated IDL, which this checkout does not carry, so they are attributes here and the values
 * below are this library's.
 */
@customElement("winui-repeat-button")
export class WinUIRepeatButton extends WinUIElement {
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
        min-height: 32px;
        min-width: 40px;
        padding: 5px 11px 6px;
        border: 1px solid var(--winui-control-stroke-default);
        border-bottom-color: var(--winui-control-stroke-secondary);
        border-radius: 4px;
        background: var(--winui-button-background);
        color: var(--winui-button-foreground);
        font: inherit;
        cursor: default;
        transition: background var(--winui-duration-faster) var(--winui-ease-standard);
      }
      :host([disabled]) button {
        pointer-events: none;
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

  @property({ type: Boolean, reflect: true }) disabled = false;
  @property({ type: Number }) delay = 500;
  @property({ type: Number }) interval = 100;

  private timer: number | null = null;

  protected override render() {
    return html`<button
      type="button"
      part="button"
      ?disabled=${this.disabled}
      @pointerdown=${this.start}
      @pointerup=${this.stop}
      @pointerleave=${this.stop}
    >
      <slot></slot>
    </button>`;
  }

  private fire() {
    this.dispatchEvent(new CustomEvent("invoke", { bubbles: true, composed: true }));
  }

  private start = () => {
    this.stop();
    this.fire();
    this.timer = window.setTimeout(
      () => {
        this.timer = window.setInterval(() => this.fire(), Math.max(1, this.interval));
      },
      Math.max(0, this.delay),
    );
  };

  private stop = () => {
    if (this.timer === null) return;
    window.clearTimeout(this.timer);
    window.clearInterval(this.timer);
    this.timer = null;
  };
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-repeat-button": WinUIRepeatButton;
  }
}
