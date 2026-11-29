import { css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { popupEnter } from "../motion/motion.js";

/**
 * `winui-tooltip`: the small label that appears beside a control.
 *
 * ToolTip_themeresources.xaml: `ToolTipBorderPadding` 9,6,9,8, `ToolTipMaxWidth` 320, a 4px
 * corner (`ControlCornerRadius`) and `ToolTipContentThemeFontSize` 12 on the
 * `ToolTipBackground` fill with `ToolTipBorderBrush` as the edge.
 *
 * The delay before it shows is a platform hover time, not part of the template, so it is an
 * attribute here and defaults to none: a page that wants the 400ms Windows uses sets it.
 */
@customElement("winui-tooltip")
export class WinUITooltip extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
        position: relative;
      }
      .tip {
        position: absolute;
        top: calc(100% + 4px);
        inset-inline-start: 0;
        z-index: 60;
        max-width: 320px;
        padding: 6px 9px 8px;
        border: 1px solid var(--winui-surface-stroke-flyout);
        border-radius: 4px;
        /* ToolTipBackgroundBrush is AcrylicInAppFillColorDefaultBrush. */
        background: color-mix(
          in srgb,
          var(--winui-acrylic-inapp-tint) calc(var(--winui-acrylic-inapp-luminosity) * 100%),
          transparent
        );
        -webkit-backdrop-filter: blur(var(--winui-acrylic-blur)) saturate(1.1);
        backdrop-filter: blur(var(--winui-acrylic-blur)) saturate(1.1);
        color: var(--winui-text-primary);
        font-size: 12px;
        line-height: 16px;
        white-space: nowrap;
        box-sizing: border-box;
      }
      .tip[hidden] {
        display: none;
      }
    `,
  ];

  @property() text = "";
  /** Show delay in ms; 0 shows at once. */
  @property({ type: Number }) delay = 0;
  @state() private open = false;

  protected override render() {
    return html`
      <slot></slot>
      <div class="tip" part="tip" role="tooltip" ?hidden=${!this.open}>${this.text}</div>
    `;
  }

  protected override firstUpdated() {
    this.addEventListener("pointerenter", this.showLater);
    this.addEventListener("pointerleave", this.hide);
    this.addEventListener("focusin", this.showLater);
    this.addEventListener("focusout", this.hide);
  }

  private showLater = () => {
    if (this.delay <= 0) this.show();
    else setTimeout(() => this.show(), this.delay);
  };

  private show() {
    if (this.open) return;
    this.open = true;
    const tip = this.renderRoot.querySelector<HTMLElement>(".tip");
    if (!tip) return;
    popupEnter(tip, "tip");
  }

  private hide = () => {
    this.open = false;
  };
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-tooltip": WinUITooltip;
  }
}
