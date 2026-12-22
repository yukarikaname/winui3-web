import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";
import { onChildrenChange } from "../internal/children.js";

/**
 * `winui-breadcrumb-bar`: the path control above a page.
 *
 * BreadcrumbBar.xaml: items are buttons at `BreadcrumbBarItemThemeFontSize`
 * (ControlContentThemeFontSize, 14) with Padding 1,3 — 1px sides, 3px top and bottom — inside
 * a `ControlCornerRadius` corner; a 12px chevron (`BreadcrumbBarChevronFontSize`, E974) with
 * `BreadcrumbBarChevronPadding` 2,0 sits between them, and the current item has none after it.
 *
 * Deviations: the framework collapses overflowing items into an ellipsis dropdown
 * (BreadcrumbBar.xaml's Ellipsis states); the port wraps instead. Pressed darkens the text to
 * TextFillColorTertiary (#72000000 light, #87FFFFFF dark,
 * Common_themeresources_any.xaml:7), which the port has no token for, so pressed keeps the
 * hover colour.
 */
@customElement("winui-breadcrumb-bar")
export class WinUIBreadcrumbBar extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
      }
    `,
  ];

  @property({ attribute: false }) items: unknown[] = [];
  /** A function bound to each owned item; slotted items keep their existing content. */
  @property({ attribute: "item-template" }) itemTemplate: string | ((data: unknown) => unknown) =
    "";

  protected override firstUpdated() {
    this.syncCurrent();
    onChildrenChange(this, () => this.syncCurrent());
  }

  protected override updated() {
    this.syncCurrent();
  }

  private syncCurrent() {
    const items = [
      ...this.querySelectorAll<HTMLElement>("winui-breadcrumb-bar-item"),
      ...this.renderRoot.querySelectorAll<HTMLElement>("winui-breadcrumb-bar-item"),
    ];
    items.forEach((item, index) => item.toggleAttribute("current", index === items.length - 1));
  }

  protected override render() {
    return html`<slot></slot>${this.items.map(
        (data, index) =>
          html`<winui-breadcrumb-bar-item ?current=${index === this.items.length - 1}>
            ${typeof this.itemTemplate === "function" ? this.itemTemplate(data) : String(data)}
          </winui-breadcrumb-bar-item>`,
      )}`;
  }
}

/** One crumb: the slot is its label, and it reports `invoke` when clicked. */
@customElement("winui-breadcrumb-bar-item")
export class WinUIBreadcrumbBarItem extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
        align-items: center;
      }
      button {
        /* PART_ItemButton's Padding 1,3 — 1px sides, 3px top and bottom
           (BreadcrumbBar.xaml:168). */
        padding: 3px 1px;
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: var(--winui-text-primary);
        font-size: var(--winui-text-body, 14px);
        font-weight: 400;
        cursor: default;
      }
      /* PointerOver moves the text to TextFillColorSecondary
         (BreadcrumbBar_themeresources.xaml:10); the background stays transparent. */
      button:hover {
        color: var(--winui-text-secondary);
      }
      .chevron {
        display: inline-flex;
        padding: 0 2px;
        font-size: 12px;
        color: var(--winui-text-primary);
      }
      :host([current]) .chevron {
        display: none;
      }
      /* The current item's text sits in PART_LastItemContentPresenter at LineHeight 20 with
         the same 1,3 padding (BreadcrumbBar.xaml:298). */
      :host([current]) button {
        line-height: 20px;
      }
    `,
  ];

  @property({ type: Boolean, reflect: true }) current = false;

  protected override render() {
    return html`
      <button type="button" part="item" @click=${this.invoke}><slot></slot></button>
      <span class="chevron icon flip" aria-hidden="true"
        >${unsafeSVG(iconMarkup("ChevronRight"))}</span
      >
    `;
  }

  private invoke() {
    if (this.current) return;
    this.dispatchEvent(new CustomEvent("invoke", { bubbles: true, composed: true }));
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-breadcrumb-bar": WinUIBreadcrumbBar;
    "winui-breadcrumb-bar-item": WinUIBreadcrumbBarItem;
  }
}
