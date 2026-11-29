import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { popupEnter } from "../motion/motion.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";

/**
 * `winui-menu-flyout`: the surface a WinUI 3 MenuFlyout presents.
 *
 * MenuFlyoutPresenterThemePadding is 0,2,0,2, the edge is 1px of
 * `MenuFlyoutPresenterBorderBrush`, and the corner is the overlay radius, 8. The fill is the
 * acrylic the presenter asks for (`MenuFlyoutPresenterBackground`), which materials.css reaches
 * as the card fill this library measured.
 */
@customElement("winui-menu-flyout")
export class WinUIMenuFlyout extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        min-width: 100px;
        padding: 2px 0;
        border: 1px solid var(--winui-surface-stroke-flyout);
        border-radius: 8px;
        /* MenuFlyoutPresenterBackground is DesktopAcrylicTransparentBrush over the system
           acrylic backdrop; the in-app acrylic tint is the closest surface here. */
        background: color-mix(
          in srgb,
          var(--winui-acrylic-inapp-tint) calc(var(--winui-acrylic-inapp-luminosity) * 100%),
          transparent
        );
        -webkit-backdrop-filter: blur(var(--winui-acrylic-blur)) saturate(1.1);
        backdrop-filter: blur(var(--winui-acrylic-blur)) saturate(1.1);
        box-shadow: 0 8px 16px rgba(0, 0, 0, 0.14);
      }
    `,
  ];

  @property({ type: Boolean, reflect: true }) override hidden = true;

  protected override render() {
    return html`<slot></slot>`;
  }

  /** A menu is a popup, so it opens the way FlyoutBase opens one. */
  protected override updated(changed: Map<string, unknown>) {
    if (!changed.has("hidden") || this.hidden) return;
    popupEnter(this);
  }
}

/**
 * `winui-menu-flyout-item`: one command.
 *
 * The item keeps a 4,2 margin and 11,8,11,9 of padding (`MenuFlyoutItemMargin`,
 * `MenuFlyoutItemThemePadding`) inside a 4px corner, with the keyboard accelerator on the
 * trailing edge. Commands do not animate: the template swaps the fill per state.
 */
@customElement("winui-menu-flyout-item")
export class WinUIMenuFlyoutItem extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
      }
      button {
        display: flex;
        align-items: center;
        gap: 12px;
        width: 100%;
        margin: 2px 4px;
        padding: 8px 11px 9px;
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: var(--winui-text-primary);
        font: inherit;
        text-align: start;
        cursor: default;
      }
      button:hover {
        background: var(--winui-subtle-fill-secondary);
      }
      button:active {
        background: var(--winui-subtle-fill-tertiary);
      }
      button:disabled {
        color: var(--winui-text-disabled);
        pointer-events: none;
      }
      .icon {
        font-size: 16px;
      }
      .label {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        white-space: nowrap;
      }
      .accelerator {
        color: var(--winui-text-secondary);
        font-size: var(--winui-text-caption, 12px);
      }
    `,
  ];

  @property() icon = "";
  @property() accelerator = "";
  @property({ type: Boolean, reflect: true }) disabled = false;

  protected override render() {
    return html`
      <button type="button" part="item" ?disabled=${this.disabled} @click=${this.invoke}>
        ${
          this.icon
            ? html`<span class="icon" aria-hidden="true">${unsafeSVG(iconMarkup(this.icon))}</span>`
            : null
        }
        <span class="label"><slot></slot></span>
        ${this.accelerator ? html`<span class="accelerator">${this.accelerator}</span>` : null}
      </button>
    `;
  }

  private invoke() {
    this.dispatchEvent(new CustomEvent("invoke", { bubbles: true, composed: true }));
  }
}

/** `winui-menu-flyout-separator`: 1px rule with a 12,4,12,4 margin. */
@customElement("winui-menu-flyout-separator")
export class WinUIMenuFlyoutSeparator extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        height: 1px;
        margin: 4px 12px;
        background: var(--winui-divider);
      }
    `,
  ];

  protected override render() {
    return html`<span></span>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-menu-flyout": WinUIMenuFlyout;
    "winui-menu-flyout-item": WinUIMenuFlyoutItem;
    "winui-menu-flyout-separator": WinUIMenuFlyoutSeparator;
  }
}
