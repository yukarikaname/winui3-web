import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { popupEnter } from "../motion/motion.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";

/**
 * `winui-teaching-tip`: the callout that explains a feature.
 *
 * TeachingTip_themeresources.xaml: `TeachingTipMinWidth` 320, `TeachingTipMaxWidth` 336,
 * `TeachingTipMinHeight` 40, `TeachingTipMaxHeight` 520, `TeachingTipButtonPanelMargin` 0,12,0,0,
 * `TeachingTipMainContentPresentMargin` 0,12,0,0, a 1px `SurfaceStrokeColorDefault` edge on
 * `SolidBackgroundFillColorTertiary`, a SemiBold title and the accent action button. It opens
 * the way a popup does, so `winui-popup` handles the entrance and this element is the surface.
 */
@customElement("winui-teaching-tip")
export class WinUITeachingTip extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        min-width: 320px;
        max-width: 336px;
        min-height: 40px;
        max-height: 520px;
        padding: 16px;
        border: 1px solid var(--winui-surface-stroke);
        border-radius: 8px;
        background: var(--winui-solid-tertiary);
        color: var(--winui-text-primary);
        box-sizing: border-box;
      }
      .head {
        display: flex;
        align-items: flex-start;
        gap: 12px;
      }
      .titles {
        flex: 1;
        min-width: 0;
      }
      .heading {
        font-weight: 600;
      }
      .subtitle {
        margin: 4px 0 0;
      }
      .close {
        display: grid;
        place-items: center;
        width: 24px;
        height: 24px;
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: inherit;
        font-size: 12px;
        cursor: default;
      }
      .close:hover {
        background: var(--winui-subtle-fill-secondary);
      }
      .body {
        margin-top: 12px;
      }
      .actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        margin-top: 12px;
      }
    `,
  ];

  @property() heading = "";
  @property() subtitle = "";
  @property({ type: Boolean, attribute: "is-open", reflect: true }) isOpen = false;

  /** A teaching tip is a popup; it opens the way FlyoutBase opens one. */
  protected override updated(changed: Map<string, unknown>) {
    if (!changed.has("isOpen") || !this.isOpen) return;
    popupEnter(this);
  }

  protected override render() {
    return html`
      <div class="head">
        <div class="titles">
          ${this.heading ? html`<div class="heading">${this.heading}</div>` : null}
          ${this.subtitle ? html`<p class="subtitle">${this.subtitle}</p>` : null}
        </div>
        <button class="close" part="close" aria-label="Close" @click=${this.close}>
          ${unsafeSVG(iconMarkup("Cancel"))}
        </button>
      </div>
      <div class="body"><slot></slot></div>
      <div class="actions"><slot name="actions"></slot></div>
    `;
  }

  private close() {
    this.isOpen = false;
    this.dispatchEvent(new CustomEvent("closed", { bubbles: true, composed: true }));
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-teaching-tip": WinUITeachingTip;
  }
}
