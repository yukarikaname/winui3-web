import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { generatedStyles } from "./repeat-button.generated.js";

/**
 * `winui-repeat-button`: a button that fires again while it is held.
 *
 * The look is the button's (ButtonPadding 11,5,11,6, a 32px minimum height, 4px corners and the
 * 83ms BrushTransition). RepeatButton adds `Delay` and `Interval`; DependencyProperty.cpp
 * gives their defaults as 500ms and 33ms. RepeatButton_Partial.cpp starts with ClickMode.Press,
 * then repeats while the pointer or Space key remains pressed.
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
        border: 1px solid transparent;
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
  private _delay = 500;
  private _interval = 33;
  private timer: number | null = null;
  private keyboardCausingRepeat = false;
  private pointerCausingRepeat = false;
  private pointerOver = false;
  private pressed = false;

  /** DependencyProperty.cpp: RepeatButton_Delay defaults to 500 and cannot be negative. */
  @property({ type: Number })
  get delay() {
    return this._delay;
  }
  set delay(value: number) {
    if (!Number.isInteger(value) || value < 0) throw new RangeError("delay must be non-negative");
    this.requestUpdate("delay", this._delay);
    this._delay = value;
  }

  /** DependencyProperty.cpp: RepeatButton_Interval defaults to 33 and must be positive. */
  @property({ type: Number })
  get interval() {
    return this._interval;
  }
  set interval(value: number) {
    if (!Number.isInteger(value) || value <= 0) throw new RangeError("interval must be positive");
    this.requestUpdate("interval", this._interval);
    this._interval = value;
  }

  protected override render() {
    return html`<button
      type="button"
      part="button"
      ?disabled=${this.disabled}
      @pointerdown=${this.onPointerDown}
      @pointerup=${this.onPointerUp}
      @pointercancel=${this.onPointerUp}
      @pointerenter=${this.onPointerEnter}
      @pointerleave=${this.onPointerLeave}
      @keydown=${this.onKeyDown}
      @keyup=${this.onKeyUp}
      @focusout=${this.onFocusOut}
    >
      <slot></slot>
    </button>`;
  }

  protected override updated(changed: Map<PropertyKey, unknown>) {
    if (changed.has("disabled") && this.disabled) this.reset();
  }

  override disconnectedCallback() {
    this.reset();
    super.disconnectedCallback();
  }

  private fire() {
    this.dispatchEvent(new CustomEvent("invoke", { bubbles: true, composed: true }));
  }

  private canRepeat() {
    return (
      !this.disabled &&
      this.pressed &&
      (this.keyboardCausingRepeat || (this.pointerCausingRepeat && this.pointerOver))
    );
  }

  /** RepeatButton_Partial.cpp UpdateRepeatState: start once, stop when neither input can repeat. */
  private updateRepeatState() {
    if (!this.canRepeat()) {
      this.stopTimer();
      return;
    }
    if (this.timer === null) this.arm(this.delay);
  }

  private arm(delay: number) {
    this.timer = window.setTimeout(() => {
      this.timer = null;
      // TickCallback changes the timer to Interval after the initial Delay and rechecks state.
      if (!this.canRepeat()) return;
      this.fire();
      this.arm(this.interval);
    }, delay);
  }

  private stopTimer() {
    if (this.timer === null) return;
    window.clearTimeout(this.timer);
    this.timer = null;
  }

  private reset() {
    this.stopTimer();
    this.keyboardCausingRepeat = false;
    this.pointerCausingRepeat = false;
    this.pressed = false;
  }

  private onPointerDown = (event: PointerEvent) => {
    const button = this.renderRoot.querySelector("button");
    if (this.disabled || event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    this.stopTimer();
    this.pointerCausingRepeat = true;
    this.pointerOver = true;
    this.pressed = true;
    if (button) {
      button.focus();
      try {
        button.setPointerCapture(event.pointerId);
      } catch {
        // Synthetic events and engines without an active pointer can still exercise the control.
      }
    }
    // RepeatButton Initialize forces ClickMode.Press, so the first Click precedes Delay.
    this.fire();
    this.updateRepeatState();
  };

  private onPointerUp = (event: PointerEvent) => {
    this.pointerCausingRepeat = false;
    this.pressed = this.keyboardCausingRepeat;
    const button = this.renderRoot.querySelector("button");
    if (button?.hasPointerCapture(event.pointerId)) button.releasePointerCapture(event.pointerId);
    this.updateRepeatState();
  };

  private onPointerEnter = () => {
    this.pointerOver = true;
    this.updateRepeatState();
  };

  private onPointerLeave = () => {
    this.pointerOver = false;
    this.updateRepeatState();
  };

  private onKeyDown = (event: KeyboardEvent) => {
    if (this.disabled) return;
    if (event.key === "Enter") {
      event.preventDefault();
      if (!event.repeat) this.fire();
      return;
    }
    if (event.key !== " ") return;
    event.preventDefault();
    if (this.keyboardCausingRepeat) return;
    this.keyboardCausingRepeat = true;
    this.pressed = true;
    this.fire();
    this.updateRepeatState();
  };

  private onKeyUp = (event: KeyboardEvent) => {
    if (event.key !== " ") return;
    event.preventDefault();
    this.keyboardCausingRepeat = false;
    this.pressed = this.pointerCausingRepeat;
    this.updateRepeatState();
  };

  private onFocusOut = () => this.reset();
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-repeat-button": WinUIRepeatButton;
  }
}
