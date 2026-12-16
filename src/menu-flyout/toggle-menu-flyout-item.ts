import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { iconMarkup } from "../internal/icons.js";
import { WinUIMenuFlyoutItem } from "./menu-flyout.js";

/** ToggleMenuFlyoutItem_Partial.cpp::Invoke flips IsChecked before raising Click. */
@customElement("winui-toggle-menu-flyout-item")
export class WinUIToggleMenuFlyoutItem extends WinUIMenuFlyoutItem {
  static override styles = [
    ...WinUIMenuFlyoutItem.styles,
    css`
      .check {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        width: 16px;
        height: 16px;
        margin-inline-end: 12px;
        font-size: 16px;
      }
    `,
  ];

  @property({ type: Boolean, reflect: true }) checked = false;

  protected override render() {
    return html`
      <button
        type="button"
        part="item"
        role="menuitemcheckbox"
        aria-checked=${String(this.checked)}
        ?disabled=${this.disabled}
        @click=${this.invoke}
      >
        <span class="check" aria-hidden="true"
          >${this.checked ? unsafeSVG(iconMarkup("CheckMark")) : null}</span
        >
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

  protected override invoke() {
    if (this.disabled) return;
    this.checked = !this.checked;
    super.invoke();
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-toggle-menu-flyout-item": WinUIToggleMenuFlyoutItem;
  }
}
