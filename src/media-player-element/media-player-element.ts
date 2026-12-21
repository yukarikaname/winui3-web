import { css, html, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";

function timeText(seconds: number): string {
  if (!Number.isFinite(seconds)) return "00:00";
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(whole / 60);
  return `${String(minutes).padStart(2, "0")}:${String(whole % 60).padStart(2, "0")}`;
}

/**
 * `winui-media-player-element`: HTML media playback with WinUI's transport-control model.
 *
 * MediaPlayerElement.h initializes AutoPlay and AreTransportControlsEnabled to false.
 * MediaTransportControls_themeresources.xaml supplies the bottom panel, 32px timeline,
 * 40x40 command buttons, 12px outer margin and 300/700ms panel fades. The redistributable
 * generated icon table has the equivalent Play/Pause symbols E768/E769 rather than the
 * template's newer private-use glyphs F5B0/F8AE, so those published outlines are used.
 * HTML's autoplay policy is deliberately preserved: AutoPlay requests playback, but a
 * browser may require a user gesture before audible media can start.
 */
@customElement("winui-media-player-element")
export class WinUIMediaPlayerElement extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        position: relative;
        width: 100%;
        min-width: 296px;
        min-height: 166.5px;
        aspect-ratio: 16 / 9;
        overflow: hidden;
        background: #000;
        color: var(--winui-text-primary);
      }
      video {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: contain;
        background: #000;
      }
      :host([stretch="Fill"]) video {
        object-fit: fill;
      }
      :host([stretch="UniformToFill"]) video {
        object-fit: cover;
      }
      :host([stretch="None"]) video {
        object-fit: none;
      }
      /* OverlayCornerRadius is 8 and ControlCornerRadius is 4 in Common_themeresources.xaml. */
      .transport {
        position: absolute;
        inset-inline: 12px;
        bottom: 12px;
        display: grid;
        grid-template-rows: 32px 16px 46px;
        max-width: 720px;
        margin-inline: auto;
        border: 1px solid var(--winui-surface-stroke-flyout);
        border-radius: 8px;
        /* MediaTransportControlsPanelBackground is AcrylicInAppFillColorDefault
           (MediaTransportControls_themeresources.xaml:6) -- the full in-app acrylic recipe
           the NavigationView's compact flyout carries. The panel sits over a <video>, where
           the recipe's blur is the part left out, so the port paints the fallback colour;
           the volume flyout below does the same. */
        background: var(--winui-acrylic-inapp-fallback);
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.24);
        opacity: 0;
        transform: translateY(50px);
        pointer-events: none;
        transition:
          opacity 700ms linear,
          transform 700ms linear;
      }
      :host([controls-visible]) .transport {
        opacity: 1;
        transform: translateY(0.5px);
        pointer-events: auto;
        transition-duration: 300ms;
      }
      .seek {
        width: calc(100% - 14px);
        min-width: 80px;
        height: 32px;
        margin: 2px 7px 1px;
        accent-color: var(--winui-accent);
      }
      .times {
        display: flex;
        justify-content: space-between;
        align-items: end;
        height: 16px;
        margin: 0 7px 2px;
        font-size: 12px;
        line-height: 16px;
        color: var(--winui-text-secondary);
      }
      .commands {
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 0;
        margin: 3px 0;
      }
      .command {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        width: 40px;
        height: 40px;
        padding: 0;
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: inherit;
        font: inherit;
      }
      .command:hover {
        background: var(--winui-subtle-fill-secondary);
      }
      .command:active {
        background: var(--winui-subtle-fill-tertiary);
      }
      .command:focus-visible,
      .seek:focus-visible,
      .volume:focus-visible {
        outline: 2px solid var(--winui-text-primary);
        outline-offset: 2px;
      }
      .icon {
        font-size: 16px;
      }
      .volume-panel {
        position: absolute;
        inset-inline-start: 40px;
        bottom: 42px;
        display: flex;
        align-items: center;
        padding: 11px 3px;
        border: 1px solid var(--winui-surface-stroke-flyout);
        border-radius: 8px;
        background: var(--winui-acrylic-inapp-fallback);
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.24);
      }
      .volume-panel[hidden] {
        display: none;
      }
      .volume {
        width: 190px;
        height: 32px;
        margin: 0 8px 0 12px;
        accent-color: var(--winui-accent);
      }
      .volume-value {
        width: 24px;
        margin: 0 16px 0 8px;
        font-size: 12px;
        text-align: end;
      }
      .error {
        position: absolute;
        inset: 12px;
        display: grid;
        place-items: center;
        padding: 12px;
        background: var(--winui-acrylic-inapp-fallback);
        color: var(--winui-text-primary);
        text-align: center;
      }
      @media (prefers-reduced-motion: reduce) {
        .transport {
          transition-duration: 0ms;
        }
      }
    `,
  ];

  @property() src = "";
  @property({ type: Boolean, attribute: "auto-play" }) autoPlay = false;
  @property({ type: Boolean, attribute: "are-transport-controls-enabled" })
  areTransportControlsEnabled = false;
  @property({ reflect: true }) poster = "";
  @property({ reflect: true }) stretch = "Uniform";
  @property({ type: Number, attribute: "playback-rate" }) playbackRate = 1;
  @property({ type: Boolean, reflect: true, attribute: "controls-visible" })
  private controlsVisible = true;
  @state() private playing = false;
  @state() private currentTime = 0;
  @state() private duration = 0;
  @state() private muted = false;
  @state() private volume = 1;
  @state() private volumeOpen = false;
  @state() private failed = false;
  private hideTimer: ReturnType<typeof setTimeout> | undefined;

  /** The media playback object, equivalent to MediaPlayerElement.MediaPlayer. */
  get mediaPlayer(): HTMLVideoElement | null {
    return this.renderRoot.querySelector("video");
  }

  get paused() {
    return this.mediaPlayer?.paused ?? true;
  }

  async play(): Promise<void> {
    await this.mediaPlayer?.play();
  }

  pause() {
    this.mediaPlayer?.pause();
  }

  override disconnectedCallback() {
    this.clearHideTimer();
    this.mediaPlayer?.pause();
    super.disconnectedCallback();
  }

  protected override updated(changed: Map<string, unknown>) {
    const video = this.mediaPlayer;
    if (!video) return;
    if (changed.has("playbackRate")) video.playbackRate = this.playbackRate;
    if (changed.has("src")) {
      this.failed = false;
      this.currentTime = 0;
      this.duration = 0;
      if (this.autoPlay && this.src) void video.play().catch(() => {});
    }
    if (changed.has("autoPlay") && this.autoPlay && video.paused && this.src) {
      void video.play().catch(() => {});
    }
    if (!this.areTransportControlsEnabled) this.clearHideTimer();
  }

  private clearHideTimer() {
    if (this.hideTimer !== undefined) clearTimeout(this.hideTimer);
    this.hideTimer = undefined;
  }

  private showControls() {
    this.clearHideTimer();
    this.controlsVisible = true;
    if (this.playing) this.scheduleHide();
  }

  private scheduleHide() {
    this.clearHideTimer();
    if (!this.areTransportControlsEnabled || !this.playing) return;
    this.hideTimer = setTimeout(() => {
      const active = (this.renderRoot as ShadowRoot).activeElement;
      if (!active) this.controlsVisible = false;
    }, 3000);
  }

  private togglePlay() {
    const video = this.mediaPlayer;
    if (!video) return;
    if (video.paused) void video.play().catch(() => {});
    else video.pause();
  }

  private seek(event: Event) {
    const value = Number((event.currentTarget as HTMLInputElement).value);
    if (this.mediaPlayer && Number.isFinite(this.duration)) this.mediaPlayer.currentTime = value;
  }

  private changeVolume(event: Event) {
    const video = this.mediaPlayer;
    if (!video) return;
    video.volume = Number((event.currentTarget as HTMLInputElement).value) / 100;
    video.muted = video.volume === 0;
  }

  private toggleMute() {
    const video = this.mediaPlayer;
    if (!video) return;
    video.muted = !video.muted;
    this.showControls();
  }

  protected override render() {
    const icon = (name: string) =>
      html`<span class="icon" aria-hidden="true">${unsafeSVG(iconMarkup(name))}</span>`;
    return html`
      <video
        src=${this.src || nothing}
        poster=${this.poster || nothing}
        ?autoplay=${this.autoPlay}
        playsinline
        preload="metadata"
        @click=${this.showControls}
        @pointermove=${this.showControls}
        @play=${() => {
          this.playing = true;
          this.failed = false;
          this.showControls();
        }}
        @pause=${() => {
          this.playing = false;
          this.showControls();
        }}
        @ended=${() => {
          this.playing = false;
          this.showControls();
        }}
        @timeupdate=${() => {
          this.currentTime = this.mediaPlayer?.currentTime ?? 0;
        }}
        @durationchange=${() => {
          this.duration = this.mediaPlayer?.duration ?? 0;
        }}
        @loadedmetadata=${() => {
          this.duration = this.mediaPlayer?.duration ?? 0;
          if (this.mediaPlayer) this.mediaPlayer.playbackRate = this.playbackRate;
        }}
        @volumechange=${() => {
          this.muted = this.mediaPlayer?.muted ?? false;
          this.volume = this.mediaPlayer?.volume ?? 1;
        }}
        @error=${() => {
          this.failed = true;
          this.playing = false;
        }}
      ></video>
      ${
        this.failed
          ? html`<div class="error" role="alert">The media could not be played.</div>`
          : nothing
      }
      ${
        this.areTransportControlsEnabled
          ? html`<div
              class="transport"
              role="group"
              aria-label="Media transport controls"
              aria-hidden=${String(!this.controlsVisible)}
              @pointermove=${this.showControls}
              @focusin=${this.showControls}
            >
              <input
                class="seek"
                type="range"
                aria-label="Seek"
                min="0"
                max=${Number.isFinite(this.duration) ? this.duration : 0}
                step="0.01"
                .value=${String(this.currentTime)}
                @input=${this.seek}
              />
              <div class="times">
                <span class="elapsed">${timeText(this.currentTime)}</span>
                <span class="remaining"
                  >-${timeText(Math.max(0, this.duration - this.currentTime))}</span
                >
              </div>
              <div class="commands">
                <button
                  class="command mute"
                  type="button"
                  aria-label="Volume"
                  aria-expanded=${String(this.volumeOpen)}
                  @click=${() => {
                    this.volumeOpen = !this.volumeOpen;
                    this.showControls();
                  }}
                >
                  ${icon(this.muted ? "Mute" : "Volume")}
                </button>
                <button
                  class="command play"
                  type="button"
                  aria-label=${this.playing ? "Pause" : "Play"}
                  @click=${this.togglePlay}
                >
                  ${icon(this.playing ? "Pause" : "Play")}
                </button>
                <button
                  class="command zoom"
                  type="button"
                  aria-label="Zoom"
                  aria-pressed=${String(this.stretch === "UniformToFill")}
                  @click=${() => {
                    this.stretch = this.stretch === "UniformToFill" ? "Uniform" : "UniformToFill";
                  }}
                >
                  ${icon("Zoom")}
                </button>
              </div>
              <div class="volume-panel" ?hidden=${!this.volumeOpen}>
                <button
                  class="command audio-mute"
                  type="button"
                  aria-label=${this.muted ? "Unmute" : "Mute"}
                  @click=${this.toggleMute}
                >
                  ${icon(this.muted ? "Mute" : "Volume")}
                </button>
                <input
                  class="volume"
                  type="range"
                  aria-label="Volume"
                  min="0"
                  max="100"
                  .value=${String(this.muted ? 0 : Math.round(this.volume * 100))}
                  @input=${this.changeVolume}
                />
                <span class="volume-value">${this.muted ? 0 : Math.round(this.volume * 100)}</span>
              </div>
            </div>`
          : nothing
      }
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-media-player-element": WinUIMediaPlayerElement;
  }
}
