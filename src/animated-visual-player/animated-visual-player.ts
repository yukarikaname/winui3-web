import { css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import type { AnimationItem } from "lottie-web";
import { WinUIElement, resetStyles } from "../internal/base.js";

interface ActivePlay {
  from: number;
  to: number;
  looped: boolean;
  duration: number;
  position: number;
  paused: boolean;
  resolve: () => void;
}

/**
 * `winui-animated-visual-player`: Lottie rendering with AnimatedVisualPlayer's playback model.
 *
 * lottie-web draws the Bodymovin JSON. AnimatedVisualPlayer.cpp drives a linear Progress
 * keyframe instead: a negative PlaybackRate starts at the end of that keyframe, Pause keeps
 * PlayAsync alive, and Stop returns to the current play's fromProgress. The small clock below
 * follows those rules rather than substituting lottie-web's differently-shaped playback API.
 */
@customElement("winui-animated-visual-player")
export class WinUIAnimatedVisualPlayer extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        width: 100%;
        height: 100%;
        overflow: hidden;
      }
      .container,
      svg {
        display: block;
        width: 100%;
        height: 100%;
      }
      .fallback {
        width: 100%;
        height: 100%;
      }
    `,
  ];

  @property() src = "";
  /* AnimatedVisualPlayer.idl: AutoPlay defaults to true. */
  @property({ type: Boolean, attribute: "auto-play" }) autoPlay = true;
  @property({ type: Number, attribute: "playback-rate" }) playbackRate = 1;
  @property({ type: Boolean, reflect: true, attribute: "is-playing" }) isPlaying = false;
  @property({ type: Boolean, reflect: true, attribute: "is-animated-visual-loaded" })
  isAnimatedVisualLoaded = false;
  @property() stretch = "Uniform";
  @state() private failed = false;

  private animation: AnimationItem | null = null;
  private loadVersion = 0;
  private loadReady: Promise<void> = Promise.resolve();
  private signalReady: () => void = () => {};
  private active: ActivePlay | null = null;
  private request = 0;
  private previousTime: number | undefined;
  private totalFrames = 0;
  private milliseconds = 0;
  private currentProgress = 0;

  /** Duration in milliseconds, matching the JSON's Composition duration after rounding. */
  get duration() {
    return this.milliseconds;
  }

  get progress() {
    return this.currentProgress;
  }

  protected override updated(changed: Map<string, unknown>) {
    if (changed.has("src")) queueMicrotask(() => void this.load());
    if (changed.has("stretch")) this.updateStretch();
    if (changed.has("autoPlay") && this.autoPlay && this.isAnimatedVisualLoaded && !this.active) {
      queueMicrotask(() => {
        if (this.autoPlay && this.isAnimatedVisualLoaded && !this.active) {
          void this.playAsync(0, 1, true);
        }
      });
    }
  }

  override connectedCallback() {
    super.connectedCallback();
    if (this.hasUpdated && this.src && !this.animation) void this.load();
  }

  override disconnectedCallback() {
    this.loadVersion += 1;
    this.cancelFrame();
    this.completePlay();
    this.animation?.destroy();
    this.animation = null;
    super.disconnectedCallback();
  }

  /** Starts a linear from/to keyframe. Calls supersede and complete an earlier play. */
  playAsync(fromProgress: number, toProgress: number, looped: boolean): Promise<void> {
    if (this.active) {
      this.renderProgress(this.active.from);
      this.completePlay();
    }
    const from = Math.min(1, Math.max(0, fromProgress));
    let to = Math.min(1, Math.max(0, toProgress));
    // AnimatedVisualPlayer.cpp's endpoint normalization avoids a zero-length reverse segment.
    if (to === 0 && from > 0) to = 1;
    const normalizedFrom = to > 0 && from === 1 ? 0 : from;
    let resolve!: () => void;
    const finished = new Promise<void>((done) => (resolve = done));
    const active: ActivePlay = {
      from: normalizedFrom,
      to,
      looped,
      duration: 0,
      position: 0,
      paused: false,
      resolve,
    };
    this.active = active;
    if (this.isAnimatedVisualLoaded) this.start(active);
    else void this.loadReady.then(() => this.start(active));
    return finished;
  }

  /** Pausing does not complete PlayAsync and therefore leaves IsPlaying set. */
  pause() {
    if (!this.active) return;
    this.active.paused = true;
    this.cancelFrame();
  }

  resume() {
    if (!this.active?.paused) return;
    this.active.paused = false;
    this.previousTime = undefined;
    this.scheduleFrame();
  }

  setProgress(progress: number) {
    this.cancelFrame();
    this.completePlay();
    this.renderProgress(Math.min(1, Math.max(0, progress)));
  }

  /** AnimatedVisualPlayer::Stop is a no-op when no PlayAsync is underway. */
  stop() {
    if (this.active) this.setProgress(this.active.from);
  }

  private async load() {
    const version = ++this.loadVersion;
    this.cancelFrame();
    this.completePlay();
    this.animation?.destroy();
    this.animation = null;
    this.isAnimatedVisualLoaded = false;
    this.failed = false;
    this.milliseconds = 0;
    this.totalFrames = 0;
    this.removeAttribute("data-duration");
    const container = this.renderRoot.querySelector(".container");
    container?.replaceChildren();
    if (!this.src) {
      this.renderProgress(0);
      return;
    }
    this.loadReady = new Promise<void>((resolve) => (this.signalReady = resolve));
    try {
      // LottieLogo1 has no expressions; the light SVG player omits the eval-based compiler.
      const { default: lottie } = await import("lottie-web/build/player/lottie_light");
      // lottie-web's XHR fallback reads responseText even when responseType=json is restricted.
      // fetch also lets us reject bad status codes before constructing the SVG.
      const response = await fetch(this.src);
      if (!response.ok) throw new Error(`Animated visual HTTP ${response.status}`);
      const animationData = await response.json();
      if (version !== this.loadVersion || !container) return;
      const animation = lottie.loadAnimation({
        container,
        renderer: "svg",
        loop: false,
        autoplay: false,
        animationData,
        rendererSettings: {
          preserveAspectRatio: this.aspectRatio(),
          progressiveLoad: false,
        },
      });
      this.animation = animation;
      animation.addEventListener("DOMLoaded", () => {
        if (version !== this.loadVersion || this.animation !== animation) return;
        this.totalFrames = animation.getDuration(true);
        this.milliseconds = animation.getDuration(false) * 1000;
        this.dataset.duration = String(Math.round(this.milliseconds));
        this.isAnimatedVisualLoaded = true;
        this.updateStretch();
        this.renderProgress(0);
        this.signalReady();
        this.dispatchEvent(new Event("load"));
        if (this.autoPlay && !this.active) void this.playAsync(0, 1, true);
      });
      animation.addEventListener("data_failed", () => this.fail(version));
    } catch {
      this.fail(version);
    }
  }

  private fail(version: number) {
    if (version !== this.loadVersion) return;
    this.isAnimatedVisualLoaded = false;
    this.failed = true;
    this.signalReady();
    this.completePlay();
    this.dispatchEvent(new Event("error"));
  }

  private start(active: ActivePlay) {
    if (this.active !== active) return;
    if (!this.isAnimatedVisualLoaded || !this.animation) {
      this.completePlay();
      return;
    }
    const distance =
      active.from > active.to ? 1 - active.from + active.to : active.to - active.from;
    active.duration = this.milliseconds * distance;
    active.position = this.playbackRate < 0 ? 1 : 0;
    if (active.duration < 20) {
      this.renderProgress(active.from);
      this.completePlay();
      return;
    }
    this.isPlaying = true;
    this.renderTimeline(active);
    this.previousTime = undefined;
    this.dispatchEvent(new CustomEvent("play-state-change", { detail: true }));
    this.scheduleFrame();
  }

  private timelineProgress(active: ActivePlay, position: number) {
    if (active.from <= active.to) {
      return active.from + (active.to - active.from) * position;
    }
    const split = (1 - active.from) / (1 - active.from + active.to);
    if (position <= split) return active.from + ((1 - active.from) * position) / split;
    return (active.to * (position - split)) / (1 - split);
  }

  private renderTimeline(active: ActivePlay) {
    this.renderProgress(this.timelineProgress(active, active.position));
  }

  private renderProgress(progress: number) {
    this.currentProgress = progress;
    this.dataset.progress = progress.toFixed(6);
    this.animation?.goToAndStop(progress * this.totalFrames, true);
  }

  private scheduleFrame() {
    if (!this.active || this.active.paused || this.request) return;
    this.request = requestAnimationFrame(this.tick);
  }

  private tick = (time: number) => {
    this.request = 0;
    const active = this.active;
    if (!active || active.paused) return;
    const elapsed = this.previousTime === undefined ? 0 : time - this.previousTime;
    this.previousTime = time;
    active.position += (elapsed / active.duration) * this.playbackRate;
    const outside =
      this.playbackRate > 0
        ? active.position >= 1
        : this.playbackRate < 0
          ? active.position <= 0
          : false;
    if (active.looped && outside) {
      active.position = ((active.position % 1) + 1) % 1;
    } else {
      active.position = Math.min(1, Math.max(0, active.position));
    }
    this.renderTimeline(active);
    if (!active.looped && outside) this.completePlay();
    else this.scheduleFrame();
  };

  private cancelFrame() {
    if (this.request) cancelAnimationFrame(this.request);
    this.request = 0;
    this.previousTime = undefined;
  }

  private completePlay() {
    const active = this.active;
    if (!active) return;
    this.cancelFrame();
    this.active = null;
    this.isPlaying = false;
    active.resolve();
    this.dispatchEvent(new CustomEvent("play-state-change", { detail: false }));
  }

  private aspectRatio() {
    switch (this.stretch.toLowerCase()) {
      case "fill":
        return "none";
      case "uniformtofill":
        return "xMidYMid slice";
      default:
        return "xMidYMid meet";
    }
  }

  private updateStretch() {
    this.renderRoot.querySelector("svg")?.setAttribute("preserveAspectRatio", this.aspectRatio());
  }

  protected override render() {
    return html`
      <div class="container" part="container"></div>
      <div class="fallback" ?hidden=${!this.failed}><slot name="fallback"></slot></div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-animated-visual-player": WinUIAnimatedVisualPlayer;
  }
}
