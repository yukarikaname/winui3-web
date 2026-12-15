import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { popupEnter } from "../motion/motion.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup, iconNameForGlyph } from "../internal/icons.js";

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
        position: fixed;
        z-index: 60;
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
      :host(:not([is-open])) {
        display: none;
      }
      .hero {
        margin: -16px -16px 12px;
        overflow: hidden;
        border-radius: 8px 8px 0 0;
      }
      .hero:empty {
        display: none;
      }
      .hero ::slotted(img),
      .hero img {
        display: block;
        width: 100%;
      }
      .head {
        display: flex;
        align-items: flex-start;
        gap: 12px;
      }
      .tip-icon {
        flex: none;
        font-size: 16px;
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
  @property({ attribute: "action-button-content" }) actionButtonContent = "";
  @property({ attribute: "close-button-content" }) closeButtonContent = "";
  @property({ attribute: false }) heroContent: HTMLElement | null = null;
  @property({ attribute: "icon-source" }) iconSource = "";
  @property({ type: Boolean, attribute: "is-light-dismiss-enabled" })
  isLightDismissEnabled = false;
  @property({ attribute: "placement-margin" }) placementMargin = "0";
  @property({ attribute: "preferred-placement" }) preferredPlacement = "auto";
  @property({ type: Boolean, attribute: "is-open", reflect: true }) isOpen = false;
  private anchor: Element | null = null;

  /** A teaching tip is a popup; it opens the way FlyoutBase opens one. */
  protected override updated(changed: Map<string, unknown>) {
    if (!changed.has("isOpen")) return;
    if (this.isOpen) {
      popupEnter(this);
      if (this.isLightDismissEnabled) {
        setTimeout(() => document.addEventListener("pointerdown", this.dismiss), 0);
      }
    } else {
      document.removeEventListener("pointerdown", this.dismiss);
    }
  }

  async show(anchor: Element) {
    this.anchor = anchor;
    this.isOpen = true;
    await this.updateComplete;
    const rect = anchor.getBoundingClientRect();
    const size = this.getBoundingClientRect();
    const values = this.placementMargin
      .split(/[\s,]+/)
      .map(Number)
      .filter(Number.isFinite);
    const margin = values.length === 4 ? values : [0, 0, 0, 0];
    const placement = this.preferredPlacement.toLowerCase();
    let left = rect.left + (rect.width - size.width) / 2;
    let top = rect.bottom + margin[3];
    if (placement === "top") top = rect.top - size.height - margin[1];
    else if (placement === "right") {
      left = rect.right + margin[2];
      top = rect.top + (rect.height - size.height) / 2;
    } else if (placement === "left") {
      left = rect.left - size.width - margin[0];
      top = rect.top + (rect.height - size.height) / 2;
    }
    this.style.left = Math.max(4, Math.min(left, window.innerWidth - size.width - 4)) + "px";
    this.style.top = Math.max(4, Math.min(top, window.innerHeight - size.height - 4)) + "px";
  }

  protected override render() {
    return html`
      <div class="hero" part="hero">${this.heroContent}<slot name="hero"></slot></div>
      <div class="head">
        ${
          this.iconSource
            ? html`<span class="tip-icon icon" aria-hidden="true">
                ${unsafeSVG(iconMarkup(iconNameForGlyph(this.iconSource)))}
              </span>`
            : null
        }
        <div class="titles">
          ${this.heading ? html`<div class="heading">${this.heading}</div>` : null}
          ${this.subtitle ? html`<p class="subtitle">${this.subtitle}</p>` : null}
        </div>
        ${
          this.closeButtonContent
            ? null
            : html`<button class="close" part="close" aria-label="Close" @click=${this.close}>
                ${unsafeSVG(iconMarkup("Cancel"))}
              </button>`
        }
      </div>
      <div class="body"><slot></slot></div>
      <div class="actions">
        ${
          this.actionButtonContent
            ? html`<winui-button appearance="accent" @click=${this.action}
                >${this.actionButtonContent}</winui-button
              >`
            : null
        }
        <slot name="actions"></slot>
        ${
          this.closeButtonContent
            ? html`<winui-button @click=${this.close}>${this.closeButtonContent}</winui-button>`
            : null
        }
      </div>
    `;
  }

  private action = () => {
    this.dispatchEvent(new CustomEvent("action", { bubbles: true, composed: true }));
  };

  private close = () => {
    this.isOpen = false;
    this.dispatchEvent(new CustomEvent("closed", { bubbles: true, composed: true }));
  };

  private dismiss = (event: PointerEvent) => {
    const path = event.composedPath();
    if (!path.includes(this) && (!this.anchor || !path.includes(this.anchor))) this.close();
  };

  override disconnectedCallback() {
    document.removeEventListener("pointerdown", this.dismiss);
    super.disconnectedCallback();
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-teaching-tip": WinUITeachingTip;
  }
}
