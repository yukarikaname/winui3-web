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
        display: grid;
        place-items: center;
        box-sizing: border-box;
      }
      /* The visible thumb is the Thumb template's Border, which overflows the 18px thumb by
         2px all round (Margin="-2", Slider_themeresources.xaml:196) — a 22px circle. Its fill
         is ControlSolidFillColorDefault (opaque white in light, #454545 in dark,
         Common_themeresources_any.xaml:228, :24) and its border the ControlElevationBorder-
         Brush gradient (:186-192); the port carries neither token, so the circle keeps the
         control fill and stroke, and the inner dot keeps the plain accent instead of the
         per-state AccentFillColor Secondary/Tertiary (:15-16). */
      .thumb::before {
        content: "";
        position: absolute;
        inset: -2px;
        border: 1px solid var(--winui-control-stroke-default);
        border-radius: 50%;
        background: var(--winui-control-fill-default);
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
        color: var(--winui-control-fill-input-active);
      }
      :host([disabled]) .ticks {
        color: var(--winui-control-strong-fill-disabled);
      }
      .dot {
        position: relative;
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
      /* The Disabled state grows the dot to the hover size on the faster curve
         (Slider_themeresources.xaml:242-250). The whole-host opacity fade stands in for the
         framework's AccentFillColorDisabled and disabled track brushes, which the port has
         no tokens for. */
      :host([disabled]) .dot {
        transform: scale(1.167);
        transition-duration: var(--winui-duration-fast);
      }
      :host([disabled]) {
        opacity: 0.5;
        pointer-events: none;
      }
      /* SliderVerticalWidth is 32. The unflipped vertical template grows downward;
         normal vertical sliders flip it so values grow upward. */
      :host([orientation="vertical" i]) {
        width: 32px;
        min-width: 32px;
        height: auto;
        min-height: 32px;
      }
      :host([orientation="vertical" i]) .track,
      :host([orientation="vertical" i]) .value {
        top: 0;
        left: 14px;
        width: 4px;
      }
      :host([orientation="vertical" i]) .track {
        bottom: 0;
      }
      :host([orientation="vertical" i]) .value {
        height: calc((100% - 18px) * var(--slider-fraction, 0) + 9px);
      }
      :host([orientation="vertical" i]) .thumb {
        top: calc((100% - 18px) * var(--slider-fraction, 0) + 9px);
        left: 7px;
        margin-top: -9px;
        margin-inline-start: 0;
      }
      :host([orientation="vertical" i]) .ticks {
        inset: 0 auto 0 0;
        width: 4px;
        height: auto;
        background-image: linear-gradient(to bottom, currentColor 0 1px, transparent 1px);
        background-size: 100% calc((100% - 18px) / var(--slider-intervals, 1));
        background-position: 0 9px;
        background-repeat: repeat-y;
      }
      :host([orientation="vertical" i]) .ticks.top {
        top: 0;
        left: 6px;
      }
      :host([orientation="vertical" i]) .ticks.bottom {
        top: 0;
        left: 22px;
      }
      :host([orientation="vertical" i]) .ticks.inline {
        top: 0;
        left: 14px;
      }
      @media (forced-colors: active) {
        .track,
        .value {
          forced-color-adjust: none;
          background: Highlight;
        }
        /* SliderTrackThemeHeight is 2 in the HighContrast dictionary
           (Slider_themeresources.xaml:81) against the 4 the other two carry (:6,110); the
           2px bar keeps the row's centre, so it rides a pixel lower. */
        .track,
        .value {
          top: 15px;
          height: 2px;
        }
      }
    `,
  ];

  @property({ type: Number }) value = 0;
  @property({ type: Number }) min = 0;
  @property({ type: Number }) max = 100;
  @property({ type: Number, attribute: "small-change" })
  get smallChange() {
    return this.step;
  }
  set smallChange(value: number) {
    this.step = value;
  }
  /** @deprecated Use small-change. */
  @property({ type: Number }) step = 1;
  @property({ type: Number, attribute: "large-change" }) largeChange = 10;
  @property({ type: Number, attribute: "step-frequency" }) stepFrequency = 1;
  /** SliderSnapsTo: StepValues or Ticks. */
  @property({ attribute: "snaps-to" }) snapsTo = "stepvalues";
  @property({ attribute: "orientation", reflect: true }) orientation = "horizontal";
  @property({ type: Boolean, attribute: "is-direction-reversed", reflect: true })
  isDirectionReversed = false;
  @property({ type: Boolean, reflect: true }) disabled = false;
  /** TickFrequency 0 hides the ticks, as TickBar does when the frequency is not positive. */
  @property({ type: Number, attribute: "tick-frequency" }) tickFrequency = 0;
  /** TickPlacement: none, top-left, bottom-right, outside or inline (WinUI's 0-4). */
  @property({ attribute: "tick-placement" }) tickPlacement = "none";

  protected override willUpdate(changed: Map<PropertyKey, unknown>) {
    super.willUpdate(changed);
    if (!this.hasUpdated) {
      // RangeBase coerces the initial Value into the locally supplied Minimum..Maximum.
      this.value = Math.min(this.max, Math.max(this.min, this.value));
    }
  }

  protected override render() {
    return html`
      <div
        class="root"
        part="root"
        role="slider"
        aria-orientation=${this.orientation.toLowerCase()}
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
    const root = this.renderRoot.querySelector<HTMLElement>(".root");
    if (root) {
      const vertical = this.orientation.toLowerCase() === "vertical";
      root.style.transform = this.isDirectionReversed
        ? vertical
          ? "none"
          : "scaleX(-1)"
        : vertical
          ? "scaleY(-1)"
          : "none";
    }
  }

  private closestStep(value: number, frequency: number) {
    if (frequency <= 0) return Math.min(this.max, Math.max(this.min, value));
    // Slider::GetClosestStep uses absolute multiples, not Minimum-relative offsets.
    const next = Math.min(this.max, Math.ceil(value / frequency) * frequency);
    const previous = Math.max(this.min, Math.floor(value / frequency) * frequency);
    return next - value < value - previous ? next : previous;
  }

  private frequency() {
    return this.snapsTo.toLowerCase() === "ticks" ? this.tickFrequency : this.stepFrequency;
  }

  private input(next: number) {
    next = Math.min(this.max, Math.max(this.min, next));
    if (next === this.value) return;
    this.value = next;
    this.dispatchEvent(new CustomEvent("input", { detail: next, bubbles: true, composed: true }));
  }

  private stepBy(direction: number, large = false) {
    const ticks = this.snapsTo.toLowerCase() === "ticks";
    const change = large
      ? ticks
        ? Math.round(this.largeChange / this.tickFrequency) * this.tickFrequency
        : this.largeChange
      : ticks
        ? this.tickFrequency
        : this.smallChange;
    this.input(this.closestStep(this.value + direction * change, this.frequency()));
    this.dispatchEvent(
      new CustomEvent("change", { detail: this.value, bubbles: true, composed: true }),
    );
  }

  private onKeyDown = (event: KeyboardEvent) => {
    if (this.disabled) return;
    const vertical = this.orientation.toLowerCase() === "vertical";
    let direction = 0;
    if (vertical && event.key === "ArrowUp") direction = 1;
    else if (vertical && event.key === "ArrowDown") direction = -1;
    else if (!vertical && event.key === "ArrowRight") direction = 1;
    else if (!vertical && event.key === "ArrowLeft") direction = -1;
    if (this.isDirectionReversed) direction *= -1;
    if (direction) {
      event.preventDefault();
      this.stepBy(direction);
      return;
    }
    if (event.key === "PageUp" || event.key === "PageDown") {
      event.preventDefault();
      this.stepBy(event.key === "PageUp" ? 1 : -1, true);
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      this.input(event.key === "Home" ? this.min : this.max);
      this.dispatchEvent(
        new CustomEvent("change", { detail: this.value, bubbles: true, composed: true }),
      );
    }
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
    const vertical = this.orientation.toLowerCase() === "vertical";
    const travel = (vertical ? box.height : box.width) - 18;
    let fraction = vertical
      ? (event.clientY - box.top - 9) / travel
      : (event.clientX - box.left - 9) / travel;
    // Undo the template flip before converting the physical point into a value.
    if (this.isDirectionReversed !== vertical) fraction = 1 - fraction;
    fraction = Math.min(1, Math.max(0, fraction));
    const raw = this.min + fraction * (this.max - this.min);
    this.input(this.closestStep(raw, this.frequency()));
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-slider": WinUISlider;
  }
}
