import { css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import "./../progress-bar/progress-bar.js";

export type RefreshVisualizerState = "idle" | "peeking" | "interacting" | "pending" | "refreshing";
export interface RefreshDeferral {
  complete(): void;
}

/**
 * `winui-pull-to-refresh`: a region that refreshes when dragged down.
 *
 * RefreshVisualizer.xaml is 100 tall with a MinHeight of 80, and its indicator is a
 * ProgressRing. ProgressRing's visual is an AnimatedVisualPlayer Lottie, which this port cannot
 * read from the sources, so the indicator here is a `winui-progress-bar` in its indeterminate
 * state -- the substitution is deliberate and marked in docs/porting.md by ProgressRing's own
 * blocked entry. ExecutionRatio is 0.8, so Pending starts above 80px and remains there until
 * the refresh deferral completes.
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
        overscroll-behavior: contain;
      }
    `,
  ];

  private _state: RefreshVisualizerState = "idle";
  @state() private pulled = 0;
  private rotation: Animation | null = null;
  private drag: { pointerId: number; originY: number; content: HTMLElement } | null = null;

  /** RefreshVisualizer.State is read-only and changes through interaction or RequestRefresh. */
  @property({ attribute: false })
  get state(): RefreshVisualizerState {
    return this._state;
  }

  /** Compatibility with the original visual-only API; setting it does not raise RefreshRequested. */
  @property({ type: Boolean })
  get refreshing() {
    return this._state === "refreshing";
  }
  set refreshing(value: boolean) {
    if (value) this.setState("refreshing");
    else this.refreshCompleted();
  }

  protected override render() {
    return html`
      <div class="visualizer" part="visualizer" aria-hidden="true">
        <span class="indicator"
          ><winui-progress-bar ?indeterminate=${this.refreshing}></winui-progress-bar
        ></span>
      </div>
      <div
        class="content"
        part="content"
        @pointerdown=${this.onPointerDown}
        @pointermove=${this.onPointerMove}
        @pointerup=${this.onPointerEnd}
        @pointercancel=${this.onPointerEnd}
      >
        <slot></slot>
      </div>
    `;
  }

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

  override disconnectedCallback() {
    this.drag = null;
    this.rotation?.cancel();
    this.rotation = null;
    super.disconnectedCallback();
  }

  private setState(next: RefreshVisualizerState) {
    if (next === this._state) return;
    const oldState = this._state;
    const oldRefreshing = this.refreshing;
    this._state = next;
    this.requestUpdate("state", oldState);
    this.requestUpdate("refreshing", oldRefreshing);
    this.dispatchEvent(
      new CustomEvent("refresh-state-change", {
        detail: { oldState, newState: next },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** RefreshVisualizer::RequestRefresh: enter Refreshing and raise RefreshRequested. */
  requestRefresh() {
    this.pulled = 80;
    this.setState("refreshing");
    this.raiseRefreshRequested();
  }

  /** RefreshVisualizer::RefreshCompleted: return to Idle and release the visualizer offset. */
  refreshCompleted() {
    this.pulled = 0;
    this.setState("idle");
  }

  private raiseRefreshRequested() {
    // Keep the original event as a compatibility alias; the native event carries a deferral.
    this.dispatchEvent(new CustomEvent("refresh", { bubbles: true, composed: true }));
    let pending = 1;
    let completed = false;
    const finish = () => {
      if (completed) return;
      completed = true;
      this.refreshCompleted();
    };
    const detail = {
      getDeferral: (): RefreshDeferral => {
        pending++;
        let done = false;
        return {
          complete: () => {
            if (done) return;
            done = true;
            pending--;
            if (pending === 0) finish();
          },
        };
      },
    };
    this.dispatchEvent(
      new CustomEvent("refresh-requested", { detail, bubbles: true, composed: true }),
    );
    // RaiseRefreshRequested decrements its own reference after invoking every handler.
    pending--;
    if (pending === 0) finish();
  }

  private onPointerDown = (event: PointerEvent) => {
    if (this.refreshing || event.button !== 0 || !event.isPrimary) return;
    const content = event.currentTarget as HTMLElement;
    const slot = content.querySelector("slot");
    const children = slot?.assignedElements({ flatten: true }) ?? [];
    if (content.scrollTop > 0 || children.some((child) => child.scrollTop > 0)) return;
    this.drag = { pointerId: event.pointerId, originY: event.clientY, content };
    this.pulled = 0;
    try {
      content.setPointerCapture(event.pointerId);
    } catch {
      // A synthetic pointer has no capture; dragging still works without it.
    }
  };

  private onPointerMove = (event: PointerEvent) => {
    if (!this.drag || this.drag.pointerId !== event.pointerId || this.refreshing) return;
    this.pulled = Math.max(0, Math.min(100, event.clientY - this.drag.originY));
    // RefreshInfoProviderImpl uses DEFAULT_EXECUTION_RATIO 0.8 over the 100px visualizer.
    if (this.pulled > 80) this.setState("pending");
    else if (this.pulled > 0) this.setState("interacting");
    else this.setState("idle");
  };

  private onPointerEnd = (event: PointerEvent) => {
    if (!this.drag || this.drag.pointerId !== event.pointerId) return;
    const { content } = this.drag;
    this.drag = null;
    if (content.hasPointerCapture(event.pointerId)) content.releasePointerCapture(event.pointerId);
    // IsInteractingForRefreshChanged: Pending requests refresh; every other state returns to Idle.
    if (this._state === "pending") this.requestRefresh();
    else {
      this.pulled = 0;
      this.setState("idle");
    }
  };
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-pull-to-refresh": WinUIPullToRefresh;
  }
}
