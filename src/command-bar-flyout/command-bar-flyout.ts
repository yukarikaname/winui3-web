import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import "./../command-bar/command-bar.js";

/**
 * `winui-command-bar-flyout`: the small command surface a right-click opens.
 *
 * A CommandBarFlyout is a FlyoutPresenter holding a CommandBar, so it takes the presenter's
 * padding (12,11,12,12), the overlay radius and the acrylic fill, and hosts the bar's 40px row.
 * Its commands are `winui-app-bar-button` elements in compact form.
 */
@customElement("winui-command-bar-flyout")
export class WinUICommandBarFlyout extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        position: absolute;
        z-index: 35;
        display: block;
        padding: 11px 12px 12px;
        border: 1px solid var(--winui-surface-stroke-flyout);
        border-radius: 8px;
        background: var(--winui-card-fill);
        box-shadow: 0 8px 16px rgba(0, 0, 0, 0.14);
        box-sizing: border-box;
      }
      :host([hidden]) {
        display: none;
      }
    `,
  ];

  @property({ type: Boolean, reflect: true }) override hidden = true;

  protected override render() {
    return html`<div role="toolbar"><slot></slot></div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-command-bar-flyout": WinUICommandBarFlyout;
  }
}
