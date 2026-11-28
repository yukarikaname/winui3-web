import { css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import "./../progress-bar/progress-bar.js";

/**
 * `winui-pull-to-refresh`: a region that refreshes when dragged down.
 *
 * RefreshVisualizer.xaml is 100 tall with a MinHeight of 80, and its indicator is a
 * ProgressRing. ProgressRing's visual is an AnimatedVisualPlayer Lottie, which this port cannot
 * read from the sources, so the indicator here is a `winui-progress-bar` in its indeterminate
 * state -- the substitution is deliberate and marked in docs/porting.md by ProgressRing's own
 * blocked entry.
 */
@customElement("winui-pull-to-refresh")
export class WinUIPullToRefresh extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        position: relative;
      }
      .visualizer {
        display: grid;
        place-items: center;
        height: 100px;
        min-height: 80px;
        margin-top: calc(-100px + var(--pull-offset, 0px));
        overflow: hidden;
      }
      .indicator {
        display: grid;
        place-items: center;
      }
      .indicator winui-progress-bar {
        width: 40px;
      }
      .content {
        touch-action: pan-y;
      }
    `,
  ];

  @property({ type: Boolean }) refreshing = false;
  @state() private pulled = 0;

  protected override render() {
    return html`
      <div class="visualizer" part="visualizer" aria-hidden=${String(!this.refreshing)}>
        <span class="indicator"
          ><winui-progress-bar ?indeterminate=${this.refreshing}></winui-progress-bar
        ></span>
      </div>
      <div class="content" part="content" @pointerdown=${this.start}><slot></slot></div>
    `;
  }

  private rotation: Animation | null = null;

  protected override updated(changed: Map<PropertyKey, unknown>) {
    this.style.setProperty("--pull-offset", this.pulled + "px");
    if (!changed.has("refreshing")) return;
    const indicator = this.renderRoot.querySelector<HTMLElement>(".indicator");
    const bar = this.renderRoot.querySelector<HTMLElement>("winui-progress-bar");
    if (!indicator || !bar) return;
    if (!this.refreshing) {
      this.rotation?.cancel();
      this.rotation = null;
      return;
    }
    // RefreshVisualizer.cpp: the indicator scales 1.5 -> 1 over 300ms ...
    bar.animate(
      [
        { transform: "scale(1)" },
        { transform: "scale(1.5)", offset: 0.5 },
        { transform: "scale(1)" },
      ],
      { duration: 300, fill: "both" },
    );
    // ... and rotates a full turn every 500ms, linearly, until the refresh ends.
    this.rotation = indicator.animate(
      [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }],
      { duration: 500, iterations: Infinity, easing: "linear" },
    );
  }

  private start = (event: PointerEvent) => {
    const content = event.currentTarget as HTMLElement;
    const originY = event.clientY;
    try {
      content.setPointerCapture(event.pointerId);
    } catch {
      // A synthetic pointer has no capture; dragging still works without it.
    }

    const move = (next: PointerEvent) => {
      this.pulled = Math.max(0, Math.min(100, next.clientY - originY));
    };
    const up = () => {
      content.removeEventListener("pointermove", move);
      content.removeEventListener("pointerup", up);
      const triggered = this.pulled >= 80;
      this.pulled = 0;
      if (triggered) {
        this.refreshing = true;
        this.dispatchEvent(new CustomEvent("refresh", { bubbles: true, composed: true }));
      }
    };
    content.addEventListener("pointermove", move);
    content.addEventListener("pointerup", up);
  };
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-pull-to-refresh": WinUIPullToRefresh;
  }
}
