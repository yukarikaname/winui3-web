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
        position: fixed;
        top: 0;
        left: 0;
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
  @property({ attribute: "full-description" }) fullDescription = "";
  /** PlacementMode: Bottom=2, Right=4, Mouse=7, Left=9, Top=10. */
  @property() placement = "bottom";
  /** x,y,width,height relative to the slotted placement target. */
  @property({ attribute: "placement-rect" }) placementRect = "";
  @property({ type: Number, attribute: "vertical-offset" }) verticalOffset = 0;
  /** Show delay in ms; 0 shows at once. */
  @property({ type: Number }) delay = 0;
  @state() private open = false;

  protected override render() {
    return html`
      <slot></slot>
      <div
        class="tip"
        part="tip"
        role="tooltip"
        aria-description=${this.fullDescription || null}
        ?hidden=${!this.open}
      >
        ${this.text}
      </div>
    `;
  }

  protected override firstUpdated() {
    this.addEventListener("pointerenter", this.showLater);
    this.addEventListener("pointerleave", this.hide);
    this.addEventListener("focusin", this.showLater);
    this.addEventListener("focusout", this.hide);
  }

  private timer = 0;
  private pointer = { x: 0, y: 0 };

  private showLater = (event?: Event) => {
    if (event instanceof PointerEvent) this.pointer = { x: event.clientX, y: event.clientY };
    clearTimeout(this.timer);
    if (this.delay <= 0) void this.show();
    else this.timer = setTimeout(() => void this.show(), this.delay);
  };

  private async show() {
    if (this.open) return;
    this.open = true;
    await this.updateComplete;
    const tip = this.renderRoot.querySelector<HTMLElement>(".tip");
    if (!tip) return;
    const target = this.getBoundingClientRect();
    const values = this.placementRect
      .split(/[\s,]+/)
      .map(Number)
      .filter(Number.isFinite);
    const rect =
      values.length === 4
        ? {
            left: target.left + values[0],
            top: target.top + values[1],
            right: target.left + values[0] + values[2],
            bottom: target.top + values[1] + values[3],
          }
        : { left: target.left, top: target.top, right: target.right, bottom: target.bottom };
    const size = tip.getBoundingClientRect();
    const placement = this.placement.toLowerCase();
    let left = rect.left;
    let top = rect.bottom + 4 + this.verticalOffset;
    if (placement === "top") top = rect.top - size.height - 4 + this.verticalOffset;
    else if (placement === "right") {
      left = rect.right + 4;
      top = rect.top + this.verticalOffset;
    } else if (placement === "left") {
      left = rect.left - size.width - 4;
      top = rect.top + this.verticalOffset;
    } else if (placement === "mouse") {
      left = this.pointer.x;
      top = this.pointer.y + 4 + this.verticalOffset;
    }
    tip.style.left = Math.max(4, Math.min(left, window.innerWidth - size.width - 4)) + "px";
    tip.style.top = Math.max(4, Math.min(top, window.innerHeight - size.height - 4)) + "px";
    popupEnter(tip, "tip");
  }

  private hide = () => {
    clearTimeout(this.timer);
    this.open = false;
  };
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-tooltip": WinUITooltip;
  }
}
