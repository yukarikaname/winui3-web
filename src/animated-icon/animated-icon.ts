import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";
import type { WinUIAnimatedVisualPlayer } from "../animated-visual-player/animated-visual-player.js";
import "../animated-visual-player/animated-visual-player.js";

type QueueBehavior = "Cut" | "QueueOne" | "SpeedUpQueueOne";
interface ActiveTransition {
  version: number;
  fromState: string;
  toState: string;
  to: number;
}

/**
 * `winui-animated-icon`: marker-driven transitions over an AnimatedVisualPlayer.
 *
 * AnimatedIcon.cpp queues state changes to the next layout cycle, resolves FromTo_Start/End,
 * cuts to a matching destination marker when no transition exists, and keeps at most one queued
 * state by default. Durations below 20ms cut immediately. The SVG produced by lottie-web is
 * recolored to currentColor, matching AnimatedVisualSource.Foreground instead of pinning black.
 */
@customElement("winui-animated-icon")
export class WinUIAnimatedIcon extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
        width: 48px;
        height: 48px;
        max-width: 100%;
        max-height: 100%;
      }
      .content,
      winui-animated-visual-player {
        display: block;
        width: 100%;
        height: 100%;
      }
      :host([dir="rtl"]:not([mirrored-when-right-to-left])) .content {
        transform: scaleX(-1);
      }
      .fallback {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 100%;
      }
    `,
  ];

  @property() src = "";
  @property({ attribute: false }) markers: Record<string, number> = {};
  @property({ reflect: true }) state = "Normal";
  @property({ attribute: "queue-behavior" }) queueBehavior: QueueBehavior = "SpeedUpQueueOne";
  @property({ type: Number, attribute: "queue-length" }) queueLength = 1;
  @property({ type: Number, attribute: "speed-up-multiplier" }) speedUpMultiplier = 2;
  @property({ type: Number, attribute: "duration-multiplier" }) durationMultiplier = 1;
  @property({ attribute: "fallback-icon" }) fallbackIcon = "Find";
  @property({ type: Boolean, attribute: "mirrored-when-right-to-left" })
  mirroredWhenRightToLeft = false;
  @property({ type: Boolean, reflect: true, attribute: "is-playing" }) isPlaying = false;

  private currentState = "Normal";
  private pendingState = "";
  private stateQueued = false;
  private queuedState = "";
  private active: ActiveTransition | null = null;
  private version = 0;
  private colorObserver?: MutationObserver;
  private colorTarget: WinUIAnimatedVisualPlayer | null = null;
  private applyColors?: () => void;

  /** AnimatedIcon.SetState is static so a parent Button/NavigationViewItem can drive the icon. */
  static setState(element: WinUIAnimatedIcon, state: string) {
    element.state = state;
  }

  private get player(): WinUIAnimatedVisualPlayer | null {
    return this.renderRoot.querySelector("winui-animated-visual-player");
  }

  protected override updated(changed: Map<string, unknown>) {
    if (changed.has("src")) {
      this.active = null;
      this.queuedState = "";
      this.isPlaying = false;
      this.currentState = this.state;
      queueMicrotask(() => this.observeColors());
    }
    if (changed.has("state") && changed.get("state") !== undefined) {
      this.pendingState = this.state;
      if (!this.stateQueued) {
        this.stateQueued = true;
        // OnStatePropertyChanged waits for the next layout cycle to coalesce parent VSM changes.
        queueMicrotask(() => {
          this.stateQueued = false;
          this.routeTransition(this.currentState, this.pendingState);
        });
      }
    }
  }

  override disconnectedCallback() {
    this.version += 1;
    this.colorObserver?.disconnect();
    if (this.colorTarget && this.applyColors) {
      this.colorTarget.removeEventListener("load", this.applyColors);
    }
    super.disconnectedCallback();
  }

  private observeColors() {
    this.colorObserver?.disconnect();
    if (this.colorTarget && this.applyColors) {
      this.colorTarget.removeEventListener("load", this.applyColors);
    }
    const player = this.player;
    const container = player?.renderRoot.querySelector(".container");
    if (!player || !container) {
      if (this.src) queueMicrotask(() => this.observeColors());
      return;
    }
    const apply = () => {
      for (const path of container.querySelectorAll("path")) {
        if (path.hasAttribute("fill") && path.getAttribute("fill") !== "none") {
          path.setAttribute("fill", "currentColor");
        }
        if (path.hasAttribute("stroke") && path.getAttribute("stroke") !== "none") {
          path.setAttribute("stroke", "currentColor");
        }
      }
    };
    apply();
    this.colorTarget = player;
    this.applyColors = apply;
    player.addEventListener("load", apply);
    this.colorObserver = new MutationObserver(apply);
    this.colorObserver.observe(container, { childList: true, subtree: true });
  }

  private routeTransition(fromState: string, toState: string) {
    if (!this.src) return;
    if (this.active && this.queueBehavior !== "Cut") {
      if (this.queuedState && this.queueLength <= 1) {
        const queued = this.queuedState;
        this.queuedState = toState;
        this.startTransition(this.currentState, queued);
        return;
      }
      this.queuedState = toState;
      if (this.queueBehavior === "SpeedUpQueueOne") {
        const active = this.active;
        this.playSegment(
          this.player?.progress ?? 0,
          active.to,
          active.fromState,
          active.toState,
          this.speedUpMultiplier,
        );
      }
      return;
    }
    // TransitionAndUpdateStates updates the logical destination before playback completes.
    this.startTransition(this.active?.toState ?? fromState, toState);
  }

  private startTransition(fromState: string, toState: string) {
    const transition = `${fromState}To${toState}`;
    const startName = `${transition}_Start`;
    const endName = `${transition}_End`;
    const start = this.markers[startName];
    const end = this.markers[endName];
    if (start !== undefined && end !== undefined) {
      this.playSegment(start, end, fromState, toState);
      return;
    }
    if (end !== undefined) return this.cut(end, toState);
    if (start !== undefined) return this.cut(start, toState);
    const direct = this.markers[transition] ?? this.markers[toState];
    if (direct !== undefined) return this.cut(direct, toState);
    const suffix = `To${toState}_End`;
    const fallback = Object.entries(this.markers).find(([name]) => name.endsWith(suffix));
    if (fallback) return this.cut(fallback[1], toState);
    const numeric = Number(toState);
    if (toState.trim() && Number.isFinite(numeric)) {
      this.playSegment(this.player?.progress ?? 0, numeric, fromState, toState);
      return;
    }
    this.cut(0, toState);
  }

  private cut(progress: number, toState: string) {
    this.version += 1;
    this.active = null;
    this.isPlaying = false;
    this.player?.setProgress(progress);
    this.completeTransition(toState);
  }

  private playSegment(
    from: number,
    to: number,
    fromState: string,
    toState: string,
    multiplier = 1,
  ) {
    const player = this.player;
    if (!player) return;
    const version = ++this.version;
    this.active = { version, fromState, toState, to };
    this.isPlaying = true;
    const milliseconds =
      (Math.abs(to - from) * player.duration * this.durationMultiplier) / multiplier;
    if (milliseconds < 20) {
      player.setProgress(to);
      this.completeTransition(toState, version);
      return;
    }
    player.playbackRate = this.durationMultiplier * multiplier;
    void player.playAsync(from, to, false).then(() => {
      if (version === this.version) this.completeTransition(toState, version);
    });
  }

  private completeTransition(toState: string, version?: number) {
    if (version !== undefined && version !== this.version) return;
    this.currentState = toState;
    this.active = null;
    this.isPlaying = false;
    if (this.queuedState) {
      const next = this.queuedState;
      this.queuedState = "";
      queueMicrotask(() => this.startTransition(this.currentState, next));
    }
  }

  protected override render() {
    return html`<div class="content" aria-hidden="true">
      ${
        this.src
          ? html`<winui-animated-visual-player
              src=${this.src}
              .autoPlay=${false}
              .playbackRate=${this.durationMultiplier}
            ></winui-animated-visual-player>`
          : html`<span class="fallback">${unsafeSVG(iconMarkup(this.fallbackIcon))}</span>`
      }
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-animated-icon": WinUIAnimatedIcon;
  }
}
