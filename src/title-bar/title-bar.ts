import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import "../icon/icon.js";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";

/**
 * `winui-title-bar`: the WinUI 3 TitleBar control.
 *
 * 48px tall, a 40px pane toggle, a 16px app icon, the caption buttons at 46x32, and one slot
 * for the content WinUI lets an app put in the middle (the Gallery puts its search box there).
 * The buttons are inert in a browser: the window belongs to the page, not to us.
 */
@customElement("winui-title-bar")
export class WinUITitleBar extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      /*
       * Metrics from TitleBar_themeresources.xaml: the bar is TitleBarExpandedHeight (48) when it
       * carries content and TitleBarCompactHeight (32) when it does not; left padding 2, pane
       * toggle 40x36 with a 2px margin, then the left-header inset 14, a 16px icon with 16px after
       * it, the CaptionTextBlockStyle title with 8px after it, and the content spanning the rest.
       * The caption buttons are drawn by the Windows compositor, not by this control; the ones
       * here are the same 46x32 hit targets for a page that has no OS chrome.
       */
      :host {
        display: block;
        height: 48px;
        color: var(--winui-text-primary);
      }
      :host([compact]) {
        height: 32px;
      }
      header {
        display: flex;
        align-items: center;
        height: 100%;
        padding-inline-start: 2px;
      }
      .back {
        display: grid;
        place-items: center;
        width: 40px;
        height: 32px;
        margin: 2px;
        padding: 0;
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: inherit;
        font-size: 16px;
        cursor: default;
      }
      .back:hover {
        background: var(--winui-subtle-fill-secondary);
      }
      .pane-toggle {
        display: grid;
        place-items: center;
        width: 40px;
        height: 32px;
        margin: 2px;
        padding: 0;
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: inherit;
        font-size: 16px;
        cursor: default;
        transition: background var(--winui-duration-faster) var(--winui-ease-standard);
      }
      .pane-toggle:hover {
        background: var(--winui-subtle-fill-secondary);
      }
      .app-icon {
        width: 16px;
        height: 16px;
        margin: 0 16px 0 14px;
        object-fit: contain;
      }
      .title,
      .subtitle {
        /* CaptionTextBlockStyle: 12px normal, NoWrap and CharacterEllipsis. */
        font-size: 12px;
        line-height: 16px;
        font-weight: 400;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .title {
        /* TitleBarTitleMargin. */
        margin-inline-end: 8px;
      }
      .subtitle {
        /* TitleBarSubtitleMargin and TitleBarSubtitleForegroundBrush. */
        margin-inline-end: 16px;
        color: var(--winui-text-secondary);
      }
      .content {
        display: flex;
        flex: 1;
        justify-content: center;
        min-width: 0;
        margin-inline-end: 16px;
      }
      .content ::slotted(*) {
        max-width: 580px;
        flex: 1;
      }
      .right-header {
        display: flex;
        flex: none;
        align-items: center;
        justify-content: flex-end;
      }
      .right-header:empty {
        display: none;
      }
      .drag {
        /* TitleBarMinDragRegionWidth. */
        width: 48px;
        flex: none;
      }
      .caption {
        display: flex;
        align-self: stretch;
      }
      .caption button {
        display: grid;
        place-items: center;
        width: 46px;
        height: 32px;
        border: 0;
        background: transparent;
        color: inherit;
        font-size: 12px;
        cursor: default;
        transition: background var(--winui-duration-faster) var(--winui-ease-standard);
      }
      .caption button:hover {
        background: var(--winui-subtle-fill-secondary);
      }
      .caption button.close:hover {
        background: #c42b1c;
        color: #ffffff;
      }
    `,
  ];

  /** The window title. Named heading because HTMLElement already owns `title`. */
  @property() heading = "";
  /** PART_SubtitleText is visible only when this is nonempty. */
  @property() subtitle = "";
  @property({ attribute: "app-icon" }) appIcon = "";
  /** Image URL or a built-in Segoe icon name; overrides app-icon. */
  @property({ attribute: "icon-source" }) iconSource = "";
  @property({ attribute: false }) rightHeader: HTMLElement | null = null;
  /** Base URL of a generated Segoe set; when set, the chrome glyphs come from there. */
  @property({ attribute: "icon-set" }) iconSet = "";
  @property({ type: Boolean, attribute: "pane-toggle" }) paneToggle = true;
  /** TitleBar.BackRequested: shown while the frame can go back. */
  @property({ type: Boolean, attribute: "has-back" }) hasBack = false;
  /** Native caption buttons, only when a host explicitly simulates an OS window. */
  @property({ type: Boolean, attribute: "caption-buttons" }) captionButtons = false;

  private onBack() {
    this.dispatchEvent(new CustomEvent("back", { bubbles: true, composed: true }));
  }

  private onPaneToggle() {
    this.dispatchEvent(new CustomEvent("pane-toggle", { bubbles: true, composed: true }));
  }

  private icon(name: string, fallback: Parameters<typeof iconMarkup>[0]) {
    return this.iconSet
      ? html`<winui-icon name=${name} set=${this.iconSet} size="16"></winui-icon>`
      : unsafeSVG(iconMarkup(fallback));
  }

  protected override render() {
    return html`
      <header part="header">
        ${
          this.hasBack
            ? html`<button
                class="back icon flip"
                part="back"
                aria-label="Back"
                @click=${this.onBack}
              >
                ${this.icon("Back", "ChevronLeft")}
              </button>`
            : null
        }
        ${
          this.paneToggle
            ? html`<button
                class="pane-toggle icon"
                part="pane-toggle"
                aria-label="Toggle pane"
                @click=${this.onPaneToggle}
              >
                ${this.icon("GlobalNavButton", "GlobalNavButton")}
              </button>`
            : null
        }
        ${
          this.iconSource
            ? /[./]/.test(this.iconSource)
              ? html`<img class="app-icon" src=${this.iconSource} alt="" />`
              : html`<span class="app-icon icon" aria-hidden="true">
                  ${unsafeSVG(iconMarkup(this.iconSource))}
                </span>`
            : this.appIcon
              ? html`<img class="app-icon" src=${this.appIcon} alt="" />`
              : null
        }
        ${this.heading ? html`<span class="title">${this.heading}</span>` : null}
        ${this.subtitle ? html`<span class="subtitle">${this.subtitle}</span>` : null}
        <div class="content"><slot></slot></div>
        <div class="right-header" part="right-header">
          ${this.rightHeader}<slot name="right-header"></slot>
        </div>
        <div class="drag" aria-hidden="true"></div>
        ${
          this.captionButtons
            ? html`<div class="caption">
                <button aria-label="Minimize">${this.icon("ChromeMinimize", "Remove")}</button>
                <button aria-label="Maximize">${this.icon("ChromeMaximize", "Stop")}</button>
                <button class="close" aria-label="Close">
                  ${this.icon("ChromeClose", "Cancel")}
                </button>
              </div>`
            : null
        }
      </header>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-title-bar": WinUITitleBar;
  }
}
