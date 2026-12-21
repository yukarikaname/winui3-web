import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";

/**
 * `winui-progress-bar`: the WinUI 3 progress bar.
 *
 * Metrics from ProgressBar_themeresources.xaml (`ProgressBarMinHeight` 3, `ProgressBarTrackHeight`
 * 1) and the colours it maps: the indicator is `AccentFillColorDefault`, the track
 * `ControlStrongStrokeColorDefault`, paused turns the indicator `SystemFillColorCaution` and
 * error `SystemFillColorCritical` over 167ms.
 *
 * The indeterminate loop is the template's storyboard: RepeatBehavior Forever, a 2s cycle in
 * which the first pill travels for 1.5s and holds, and the second holds for 0.75s and then
 * travels, both on cubic-bezier(0.4, 0, 0.6, 1). The exact pill geometry comes from
 * TemplateSettings, computed in ProgressBar.cpp, so the widths here are proportional.
 */
@customElement("winui-progress-bar")
export class WinUIProgressBar extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        position: relative;
        height: 3px;
        margin: 4px 0;
        --bar-fill: var(--winui-accent);
      }
      :host([state="paused"]) {
        --bar-fill: var(--winui-caution);
      }
      :host([state="error"]) {
        --bar-fill: var(--winui-critical);
      }
      .track {
        position: absolute;
        inset: 1px 0 auto;
        height: 1px;
        background: var(--winui-control-strong-stroke-default);
      }
      .done {
        position: absolute;
        inset: 0 auto 0 0;
        width: var(--bar-value, 0%);
        background: var(--bar-fill);
        transition: width var(--winui-duration-fast) var(--winui-ease-standard);
      }
      /* WinUI's HighContrast dictionary repaints the bar per state: running goes
         SystemColorHighlightColor, paused SystemColorWindowTextColor, error
         SystemColorHotlightColor (ProgressBar_themeresources.xaml:14-18). Without
         this the browser flattens every fill to Canvas and the bar reads as empty.
         CSS has no Hotlight keyword, so the error fill keeps the critical token --
         visible, and still red. */
      @media (forced-colors: active) {
        .done {
          forced-color-adjust: none;
          background: Highlight;
        }
        :host([state="paused"]) .done {
          background: CanvasText;
        }
        :host([state="error"]) .done {
          background: var(--winui-critical);
        }
      }
      .pill {
        display: none;
        position: absolute;
        inset: 0 auto 0 0;
        width: 30%;
        background: var(--bar-fill);
      }
      :host([indeterminate]) .track,
      :host([indeterminate]) .done {
        display: none;
      }
      :host([indeterminate]) .pill {
        display: block;
      }
      /* First pill: travels 1.5s of the 2s cycle, then holds. */
      @keyframes winui-bar-first {
        0% {
          transform: translateX(-100%);
          animation-timing-function: cubic-bezier(0.4, 0, 0.6, 1);
        }
        75% {
          transform: translateX(333%);
          animation-timing-function: linear;
        }
        100% {
          transform: translateX(333%);
        }
      }
      /* Second pill: holds until 0.75s, then travels to the end of the cycle. */
      @keyframes winui-bar-second {
        0% {
          transform: translateX(-100%);
          animation-timing-function: linear;
        }
        37.5% {
          transform: translateX(-100%);
          animation-timing-function: cubic-bezier(0.4, 0, 0.6, 1);
        }
        100% {
          transform: translateX(333%);
        }
      }
      :host([indeterminate]) .first {
        animation: winui-bar-first 2s infinite;
      }
      :host([indeterminate]) .second {
        animation: winui-bar-second 2s infinite;
      }
      @media (prefers-reduced-motion: reduce) {
        .pill {
          animation: none !important;
        }
      }
    `,
  ];

  /** Fraction complete, 0 to 1. */
  @property({ type: Number }) value = 0;
  @property({ type: Boolean, reflect: true }) indeterminate = false;
  @property({ reflect: true }) state = "";

  protected override render() {
    const percent = Math.max(0, Math.min(1, this.value)) * 100;
    return html`
      <div class="track" part="track"></div>
      <div class="done" part="indicator" style=${"--bar-value: " + percent + "%"}></div>
      <div class="pill first" part="indicator"></div>
      <div class="pill second" part="indicator"></div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-progress-bar": WinUIProgressBar;
  }
}
