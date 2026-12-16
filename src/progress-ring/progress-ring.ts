import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import {
  determinateTrim,
  generatedStyles,
  ringControls,
  ringDuration,
  ringEasing,
  ringGeometry,
  ringVisibleAt,
} from "./progress-ring.generated.js";

const trueUnlessFalse = {
  fromAttribute: (value: string | null) => value === null || value !== "false",
  toAttribute: (value: boolean) => String(value),
};

const clamp = (value: number, min: number, max: number) =>
  Number.isNaN(value) ? value : Math.min(max, Math.max(min, value));

/* CubicBezierEasingFunction_0 in both generated AnimatedVisuals files. */
function ease(progress: number) {
  if (progress <= 0 || progress >= 1) return clamp(progress, 0, 1);
  const [x1, y1, x2, y2] = ringControls;
  const curve = (t: number, a: number, b: number) =>
    3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t ** 2 * b + t ** 3;
  let t = progress;
  for (let iteration = 0; iteration < 12; iteration += 1) {
    const x = curve(t, x1, x2) - progress;
    if (Math.abs(x) < 1e-7) break;
    const slope = 3 * (1 - t) ** 2 * x1 + 6 * (1 - t) * t * (x2 - x1) + 3 * t ** 2 * (1 - x2);
    if (Math.abs(slope) < 1e-7) break;
    t -= x / slope;
  }
  return curve(t, y1, y2);
}

/* TrimEndScalarAnimation_0_to_1: interpolate the published keys, including the final hold. */
function trimAt(progress: number) {
  const p = clamp(progress, 0, 1);
  if (p <= determinateTrim[0][0]) return determinateTrim[0][1];
  for (let index = 1; index < determinateTrim.length; index += 1) {
    const [end, endValue] = determinateTrim[index];
    const [start, startValue] = determinateTrim[index - 1];
    if (p > end) continue;
    if (endValue === startValue) return startValue;
    const local = (p - start) / (end - start);
    return startValue + (endValue - startValue) * ease(local);
  }
  return determinateTrim[determinateTrim.length - 1][1];
}

/**
 * `winui-progress-ring`: the current Lottie-backed WinUI 3 ProgressRing.
 *
 * ProgressRing.xaml supplies 32px defaults, 16px minima, Inactive opacity 0 and transparent
 * background. AnimatedVisuals/ProgressRingIndeterminate.cpp supplies the 2s, 900-degree rotor
 * and its two alternating trimmed arcs; ProgressRingDeterminate.cpp supplies the range trim.
 * Those values are extracted by tools/progress-ring.py, not approximated here.
 */
@customElement("winui-progress-ring")
export class WinUIProgressRing extends WinUIElement {
  static override styles = [
    resetStyles,
    generatedStyles,
    css`
      :host {
        display: inline-flex;
        flex: none;
        align-items: center;
        justify-content: center;
        pointer-events: none;
        color: var(--winui-accent);
        opacity: 1;
      }
      :host([is-active="false"]) {
        opacity: 0;
      }
      :host([is-active="false"]) .rotor,
      :host([is-active="false"]) .grow,
      :host([is-active="false"]) .shrink {
        animation: none;
      }
      svg {
        display: block;
        width: 100%;
        height: 100%;
        overflow: visible;
      }
      circle {
        fill: none;
        stroke-linecap: round;
      }
    `,
  ];

  private currentValue = 0;
  private currentMin = 0;
  private currentMax = 100;

  /** RangeBase.Value, coerced into Minimum..Maximum like ProgressRing::CoerceValue. */
  @property({ type: Number })
  get value() {
    return this.currentValue;
  }
  set value(next: number) {
    const old = this.currentValue;
    this.currentValue = clamp(next, this.currentMin, this.currentMax);
    this.requestUpdate("value", old);
  }

  @property({ type: Number })
  get min() {
    return this.currentMin;
  }
  set min(next: number) {
    const old = this.currentMin;
    const oldValue = this.currentValue;
    this.currentMin = Math.min(next, this.currentMax);
    this.currentValue = clamp(this.currentValue, this.currentMin, this.currentMax);
    this.requestUpdate("min", old);
    this.requestUpdate("value", oldValue);
  }

  @property({ type: Number })
  get max() {
    return this.currentMax;
  }
  set max(next: number) {
    const old = this.currentMax;
    const oldValue = this.currentValue;
    this.currentMax = Math.max(next, this.currentMin);
    this.currentValue = clamp(this.currentValue, this.currentMin, this.currentMax);
    this.requestUpdate("max", old);
    this.requestUpdate("value", oldValue);
  }

  @property({ attribute: "is-active", reflect: true, converter: trueUnlessFalse })
  isActive = true;
  @property({ attribute: "indeterminate", reflect: true, converter: trueUnlessFalse })
  indeterminate = true;
  /** Control.Foreground; the usual CSS color property is also accepted. */
  @property() foreground = "";
  /** Control.Background, painted as the Lottie track rather than a rectangular host fill. */
  @property() background = "";

  private progress(value = this.value, min = this.min, max = this.max) {
    const range = max - min;
    if (!(range > 0) || Number.isNaN(value)) return 0;
    return clamp((value - min) / range, 0, 1);
  }

  protected override render() {
    const geometry = this.indeterminate ? ringGeometry.indeterminate : ringGeometry.determinate;
    const viewBox = `0 0 ${geometry.size} ${geometry.size}`;
    const track = this.background || "transparent";
    const foreground = this.foreground || "currentColor";
    if (this.indeterminate) {
      return html`
        <svg viewBox=${viewBox} aria-hidden="true">
          <circle
            class="track"
            cx=${geometry.center}
            cy=${geometry.center}
            r=${geometry.radius}
            stroke=${track}
            stroke-width=${geometry.stroke}
          />
          <g class="rotor">
            <circle
              class="grow"
              pathLength="100"
              cx=${geometry.center}
              cy=${geometry.center}
              r=${geometry.radius}
              stroke=${foreground}
              stroke-width=${geometry.stroke}
            />
            <circle
              class="shrink"
              pathLength="100"
              cx=${geometry.center}
              cy=${geometry.center}
              r=${geometry.radius}
              stroke=${foreground}
              stroke-width=${geometry.stroke}
            />
          </g>
        </svg>
      `;
    }
    const trim = trimAt(this.progress());
    return html`
      <svg viewBox=${viewBox} aria-hidden="true">
        <circle
          class="track"
          cx=${geometry.center}
          cy=${geometry.center}
          r=${geometry.radius}
          stroke=${track}
          stroke-width=${geometry.stroke}
        />
        <circle
          class="indicator"
          pathLength="100"
          cx=${geometry.center}
          cy=${geometry.center}
          r=${geometry.radius}
          stroke=${foreground}
          stroke-width=${geometry.stroke}
          stroke-dasharray="${trim * 100} ${100 - trim * 100}"
          opacity=${this.progress() < ringVisibleAt ? 0 : 1}
        />
      </svg>
    `;
  }

  protected override updated(changed: Map<PropertyKey, unknown>) {
    this.setAttribute("role", "progressbar");
    if (this.isActive) this.removeAttribute("aria-hidden");
    else this.setAttribute("aria-hidden", "true");
    for (const [name, value] of [
      ["aria-valuemin", this.min],
      ["aria-valuemax", this.max],
      ["aria-valuenow", this.value],
    ] as const) {
      if (!this.indeterminate && this.isActive) this.setAttribute(name, String(value));
      else this.removeAttribute(name);
    }

    const rangeChanged = ["value", "min", "max"].some((name) => changed.has(name));
    if (!this.hasUpdated || !rangeChanged || this.indeterminate || !this.isActive) return;
    const indicator = this.renderRoot.querySelector<SVGCircleElement>(".indicator");
    if (!indicator) return;
    indicator.getAnimations().forEach((animation) => animation.cancel());
    const oldValue = changed.has("value") ? Number(changed.get("value")) : this.value;
    const oldMin = changed.has("min") ? Number(changed.get("min")) : this.min;
    const oldMax = changed.has("max") ? Number(changed.get("max")) : this.max;
    const from = this.progress(oldValue, oldMin, oldMax);
    const to = this.progress();
    // ProgressRing::UpdateLottieProgress: increases play, decreases SetProgress immediately.
    if (to > from) this.play(indicator, from, to);
  }

  private play(indicator: SVGCircleElement, from: number, to: number) {
    const points = [
      from,
      ...determinateTrim.map(([progress]) => progress).filter((p) => p > from && p < to),
      to,
    ];
    const frames = points.map((progress, index) => {
      const trim = trimAt(progress);
      return {
        offset: (progress - from) / (to - from),
        strokeDasharray: `${trim * 100} ${100 - trim * 100}`,
        opacity: progress < ringVisibleAt ? 0 : 1,
        easing: index === 0 && progress < ringVisibleAt ? "steps(1, end)" : ringEasing,
      };
    });
    indicator.animate(frames, { duration: ringDuration * (to - from), easing: "linear" });
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-progress-ring": WinUIProgressRing;
  }
}
