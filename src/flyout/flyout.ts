import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { placeFlyout } from "../internal/flyout.js";

/**
 * `winui-flyout`: the surface a WinUI 3 Flyout presents.
 *
 * FlyoutPresenter: `FlyoutContentThemePadding` 12,11,12,12, `FlyoutThemeMinWidth` 96,
 * `FlyoutThemeMaxWidth` 456, `FlyoutThemeMinHeight` 40, a 1px `FlyoutBorderThemeThickness` edge
 * and the 8px overlay radius.
 */
@customElement("winui-flyout")
export class WinUIFlyout extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        min-width: 96px;
        max-width: 456px;
        min-height: 40px;
        padding: 11px 12px 12px;
        border: 1px solid var(--winui-surface-stroke-flyout);
        border-radius: 8px;
        /* FlyoutPresenterBackground is AcrylicInAppFillColorDefaultBrush. */
        background: color-mix(
          in srgb,
          var(--winui-acrylic-inapp-tint) calc(var(--winui-acrylic-inapp-luminosity) * 100%),
          transparent
        );
        -webkit-backdrop-filter: blur(var(--winui-acrylic-blur)) saturate(1.1);
        backdrop-filter: blur(var(--winui-acrylic-blur)) saturate(1.1);
        box-shadow: 0 8px 16px rgba(0, 0, 0, 0.14);
        box-sizing: border-box;
      }
    `,
  ];

  @property() key = "";
  @property() placement = "auto";
  @property({ type: Boolean, reflect: true }) override hidden = true;

  async show(anchor: Element) {
    this.hidden = false;
    await this.updateComplete;
    placeFlyout(this, anchor);
  }

  hide() {
    this.hidden = true;
  }

  protected override render() {
    return html`<slot></slot>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-flyout": WinUIFlyout;
  }
}
