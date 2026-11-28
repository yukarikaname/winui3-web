import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { resetStyles } from "../internal/base.js";
import { WinUIFormElement } from "../internal/form.js";

/**
 * `winui-slider`: the WinUI 3 horizontal slider.
 *
 * Slider_themeresources.xaml: `SliderHorizontalHeight` 32, `SliderTrackThemeHeight` 4, an
 * 18x18 thumb (`SliderHorizontalThumbWidth`/`Height`) holding a 12px inner dot
 * (`SliderInnerThumbWidth`/`Height`). The groove is `ControlStrongFillColorDefault` and the
 * filled part is `SliderTrackValueFill`, which generic.xaml binds to the accent.
 */
@customElement("winui-slider")
export class WinUISlider extends WinUIFormElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        height: 32px;
        min-width: 120px;
      }
      .root {
        position: relative;
        height: 100%;
        cursor: default;
        touch-action: none;
      }
      .track,
      .value {
        position: absolute;
        top: 14px;
        height: 4px;
        border-radius: 2px;
      }
      .track {
        inset-inline-start: 0;
        inset-inline-end: 0;
        background: var(--winui-control-strong-fill, var(--winui-control-strong-stroke-default));
      }
      .value {
        inset-inline-start: 0;
        width: var(--slider-value, 0%);
        background: var(--winui-accent);
      }
      .thumb {
        position: absolute;
        top: 7px;
        left: var(--slider-value, 0%);
        width: 18px;
        height: 18px;
        margin-inline-start: -9px;
        border: 1px solid var(--winui-control-stroke-default);
        border-radius: 50%;
        background: var(--winui-control-fill-default);
        display: grid;
        place-items: center;
        box-sizing: border-box;
      }
      /*
       * The thumb's inner dot scales between states, which is the Slider's own
       * animation: Normal 0.86 over ControlFastAnimationDuration (167ms), pointer
       * over 1.167 and pressed 0.71 over ControlNormalAnimationDuration (250ms),
       * all on ControlFastOutSlowInKeySpline.
       */
      .dot {
        width: 12px;
        height: 12px;
        border-radius: 50%;
        background: var(--winui-accent);
        transform: scale(0.86);
        transition: transform var(--winui-duration-fast) var(--winui-ease-standard);
      }
      .root:hover .dot {
        transform: scale(1.167);
        transition-duration: var(--winui-duration-normal);
      }
      .root:active .dot {
        transform: scale(0.71);
        transition-duration: var(--winui-duration-normal);
      }
      :host([disabled]) {
        opacity: 0.5;
        pointer-events: none;
      }
      @media (forced-colors: active) {
        .track,
        .value {
          forced-color-adjust: none;
          background: Highlight;
        }
      }
    `,
  ];

  /** Position between 0 and 1, or between min and max when they are set. */
  @property({ type: Number }) value = 0;
  @property({ type: Number }) min = 0;
  @property({ type: Number }) max = 1;
  @property({ type: Number }) step = 1;
  @property({ type: Boolean, reflect: true }) disabled = false;

  protected override render() {
    return html`
      <div
        class="root"
        part="root"
        role="slider"
        aria-orientation="horizontal"
        tabindex=${this.disabled ? "-1" : "0"}
        aria-valuemin=${this.min}
        aria-valuemax=${this.max}
        aria-valuenow=${this.value}
        aria-disabled=${this.disabled}
        @pointerdown=${this.onPointerDown}
        @keydown=${this.onKeyDown}
      >
        <div class="track"></div>
        <div class="value"></div>
        <div class="thumb"><span class="dot"></span></div>
      </div>
    `;
  }

  private fraction(): number {
    const span = this.max - this.min;
    if (span === 0) return 0;
    return Math.min(1, Math.max(0, (this.value - this.min) / span));
  }

  protected override formValue() {
    return String(this.value);
  }

  protected override updated(changed: Map<PropertyKey, unknown>) {
    super.updated(changed);
    for (const node of this.renderRoot.querySelectorAll<HTMLElement>(".value, .thumb")) {
      node.style.setProperty("--slider-value", this.fraction() * 100 + "%");
    }
  }

  private onKeyDown = (event: KeyboardEvent) => {
    if (this.disabled) return;
    const span = this.max - this.min;
    const step = this.step || (span ? span / 100 : 1);
    let next = this.value;
    if (event.key === "ArrowRight" || event.key === "ArrowUp") next += step;
    else if (event.key === "ArrowLeft" || event.key === "ArrowDown") next -= step;
    else if (event.key === "PageUp") next += step * 10;
    else if (event.key === "PageDown") next -= step * 10;
    else if (event.key === "Home") next = this.min;
    else if (event.key === "End") next = this.max;
    else return;
    event.preventDefault();
    next = Math.min(this.max, Math.max(this.min, next));
    if (next === this.value) return;
    this.value = next;
    this.dispatchEvent(
      new CustomEvent("input", { detail: this.value, bubbles: true, composed: true }),
    );
    this.dispatchEvent(
      new CustomEvent("change", { detail: this.value, bubbles: true, composed: true }),
    );
  };

  private onPointerDown = (event: PointerEvent) => {
    const root = event.currentTarget as HTMLElement;
    root.setPointerCapture(event.pointerId);
    this.track(event, root);
    const move = (next: PointerEvent) => this.track(next, root);
    const up = () => {
      root.removeEventListener("pointermove", move);
      root.removeEventListener("pointerup", up);
      this.dispatchEvent(
        new CustomEvent("change", { detail: this.value, bubbles: true, composed: true }),
      );
    };
    root.addEventListener("pointermove", move);
    root.addEventListener("pointerup", up);
  };

  private track(event: PointerEvent, root: HTMLElement) {
    const box = root.getBoundingClientRect();
    const fraction = Math.min(1, Math.max(0, (event.clientX - box.left) / box.width));
    this.value = this.min + fraction * (this.max - this.min);
    this.dispatchEvent(
      new CustomEvent("input", { detail: this.value, bubbles: true, composed: true }),
    );
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-slider": WinUISlider;
  }
}
