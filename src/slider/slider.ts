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
        /* The thumb travels the track minus its own width, so the fill ends on its centre. */
        width: calc((100% - 18px) * var(--slider-fraction, 0) + 9px);
        background: var(--winui-accent);
      }
      .thumb {
        position: absolute;
        top: 7px;
        left: calc((100% - 18px) * var(--slider-fraction, 0) + 9px);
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
      /*
       * TickBar: 1px marks across track - thumb width, starting at the thumb centre offset,
       * 4px tall (SliderOutsideTickBarThemeHeight) and held 4px off the 4px track.
       */
      .ticks {
        position: absolute;
        inset-inline: 0;
        height: 4px;
        background-image: linear-gradient(to right, currentColor 0 1px, transparent 1px);
        background-size: calc((100% - 18px) / var(--slider-intervals, 1)) 100%;
        background-position: 9px 0;
        background-repeat: repeat-x;
        color: var(--winui-control-strong-fill, var(--winui-control-strong-stroke-default));
        pointer-events: none;
      }
      .ticks.top {
        top: 6px;
      }
      .ticks.bottom {
        top: 22px;
      }
      .ticks.inline {
        top: 14px;
        color: var(--winui-control-fill-input-active, var(--winui-control-fill-default));
      }
      :host([disabled]) .ticks {
        color: var(--winui-control-strong-fill-disabled, var(--winui-text-disabled));
      }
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
  /** TickFrequency 0 hides the ticks, as TickBar does when the frequency is not positive. */
  @property({ type: Number, attribute: "tick-frequency" }) tickFrequency = 0;
  /** TickPlacement: none, top-left, bottom-right, outside or inline (WinUI's 0-4). */
  @property({ attribute: "tick-placement" }) tickPlacement = "none";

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
        ${this.renderTicks()}
        <div class="value"></div>
        <div class="thumb"><span class="dot"></span></div>
      </div>
    `;
  }

  private placement(): number {
    const value = String(this.tickPlacement)
      .toLowerCase()
      .replace(/[\s_-]/g, "");
    const byName: Record<string, number> = {
      none: 0,
      topleft: 1,
      bottomright: 2,
      outside: 3,
      inline: 4,
    };
    return byName[value] ?? (Number(this.tickPlacement) || 0);
  }

  private renderTicks() {
    if (this.tickFrequency <= 0) return null;
    const intervals = Math.max(1, (this.max - this.min) / this.tickFrequency);
    const style = "--slider-intervals:" + intervals;
    const placement = this.placement();
    const bar = (where: string) => html`<div class="ticks ${where}" style=${style}></div>`;
    return html`${placement === 1 || placement === 3 ? bar("top") : null}
    ${placement === 2 || placement === 3 ? bar("bottom") : null}
    ${placement === 4 ? bar("inline") : null}`;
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
      node.style.setProperty("--slider-fraction", String(this.fraction()));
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
    // The thumb is 18px wide and stays inside the track, so its centre runs 9..width-9.
    const travel = box.width - 18;
    const fraction = Math.min(1, Math.max(0, (event.clientX - box.left - 9) / travel));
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
