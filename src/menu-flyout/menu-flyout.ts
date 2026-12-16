import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { popupEnter } from "../motion/motion.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";
import { placeFlyout } from "../internal/flyout.js";
import "./menu-flyout-sub-item.js";
export { WinUIMenuFlyoutSubItem } from "./menu-flyout-sub-item.js";

/**
 * `winui-menu-flyout`: the surface a WinUI 3 MenuFlyout presents.
 *
 * MenuFlyoutPresenterThemePadding is 0,2,0,2, the edge is 1px of
 * `MenuFlyoutPresenterBorderBrush`, and the corner is the overlay radius, 8. It is at least
 * `MenuFlyoutThemeMinHeight` 32 tall and `FlyoutThemeMinWidth` 96 wide -- 240 when the flyout
 * was opened by touch (`FlyoutThemeTouchMinWidth`). The fill is the acrylic the presenter asks
 * for (`MenuFlyoutPresenterBackground`), which materials.css reaches as the card fill this
 * library measured.
 */
@customElement("winui-menu-flyout")
export class WinUIMenuFlyout extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        /* The presenter is a popup that measures to its items, not to the space it is given. */
        width: fit-content;
        /* MenuFlyout_themeresources.xaml:256,283 (MinHeight 32, MinWidth FlyoutThemeMinWidth)
           and generic.xaml:53-54 (96 for pointer/keyboard, 240 for touch, picked by
           MenuFlyoutPresenter_Partial.cpp:911-936). */
        min-width: 96px;
        min-height: 32px;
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
        /* MenuFlyoutItemThemePadding 11,8,11,9 is the touch row; a fine pointer gets
           MenuFlyoutItemThemePaddingNarrow 11,4,11,5 instead (MenuFlyoutItemBase_Partial.cpp:
           56-59, MenuFlyout_themeresources.xaml:260-261). A coarse pointer stands in for a
           touch-opened flyout, which also takes the 240px width. */
        --item-padding: 8px 11px 9px;
      }
      /* WinUI picks between the two paddings from the device that opened the flyout; the CSS
         pointer media feature is the closest stand-in for that. */
      @media (pointer: fine) {
        :host {
          --item-padding: 4px 11px 5px;
        }
      }
      @media (pointer: coarse) {
        :host {
          min-width: 240px;
        }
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

  protected override firstUpdated() {
    this.setAttribute("role", "menu");
    this.addEventListener("keydown", this.onKeyDown);
  }

  /** A menu is a popup, so it opens the way FlyoutBase opens one. */
  protected override updated(changed: Map<string, unknown>) {
    if (!changed.has("hidden") || this.hidden) return;
    popupEnter(this);
    /* FlyoutBase moves focus into the presenter as it opens (FlyoutBase_partial.cpp:
       2254-2312), which starts the keyboard on the first command. */
    this.commands()[0]?.focus();
  }

  /** The commands the presenter can focus, in order. Separators carry no button and disabled
      items are not focusable, so both are skipped (MenuFlyoutPresenter_Partial.cpp:158-200). */
  private commands(): HTMLButtonElement[] {
    const items = [
      ...this.querySelectorAll<WinUIMenuFlyoutItem>(
        "winui-menu-flyout-item, winui-menu-flyout-sub-item, winui-radio-menu-flyout-item, winui-toggle-menu-flyout-item, winui-split-menu-flyout-item",
      ),
    ];
    return items.flatMap((item) => {
      const button = item.renderRoot.querySelector<HTMLButtonElement>("button");
      return button && !button.disabled ? [button] : [];
    });
  }

  /** Move the focus one command down or up, wrapping at either end
      (MenuFlyoutPresenter_Partial.cpp:111-156). */
  private cycle(down: boolean) {
    const commands = this.commands();
    if (!commands.length) return;
    const focused = commands.findIndex((command) => {
      const root = command.getRootNode() as ShadowRoot;
      return root.host === document.activeElement;
    });
    const next =
      focused === -1
        ? down
          ? 0
          : commands.length - 1
        : (focused + (down ? 1 : -1) + commands.length) % commands.length;
    commands[next].focus();
  }

  private onKeyDown = (event: KeyboardEvent) => {
    if (this.hidden) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      /* KeyPress::MenuFlyoutPresenter marks up/down handled, so no owner sees them
         (MenuFlyoutKeyPressProcess.h:13-26). */
      event.preventDefault();
      event.stopPropagation();
      this.cycle(event.key === "ArrowDown");
    } else if (event.key === "Tab") {
      /* Tab stays inside the menu (MenuFlyoutKeyPressProcess.h:27-30). */
      event.preventDefault();
    }
  };
}

/**
 * `winui-menu-flyout-item`: one command.
 *
 * The item keeps a 4,2 margin and 11,8,11,9 of padding (`MenuFlyoutItemMargin`,
 * `MenuFlyoutItemThemePadding`) inside a 4px corner, with the keyboard accelerator on the
 * trailing edge. An icon takes a 16x16 box and the text follows it at 28 (`IconPlaceholder`),
 * and the accelerator keeps 24,0,0,0 of clearance in the caption ramp
 * (MenuFlyout_themeresources.xaml:393). Commands do not animate: the template swaps the fill
 * per state.
 */
@customElement("winui-menu-flyout-item")
export class WinUIMenuFlyoutItem extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        /* flow-root keeps the 4,2 item margin inside the item: XAML never collapses margins,
           and a collapsed margin would eat the separator's own 1px. */
        display: flow-root;
      }
      button {
        display: flex;
        align-items: center;
        /* The row stretches across the presenter; 100% would add the 4px item margin on top of
           the full width and bleed the fill past the presenter border. */
        width: calc(100% - 8px);
        margin: 2px 4px;
        padding: var(--item-padding, 8px 11px 9px);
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
        margin-inline-end: 12px;
      }
      .label {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        white-space: nowrap;
      }
      /* CaptionTextBlockStyle with MenuFlyoutItemChevronMargin's 24 and the template's 4px
         top inset, right aligned against the trailing edge. */
      .accelerator {
        margin-block-start: 4px;
        margin-inline-start: 24px;
        color: var(--winui-text-secondary);
        font-size: var(--winui-text-caption, 12px);
        line-height: var(--winui-leading-caption, 16px);
        text-align: right;
        white-space: nowrap;
      }
    `,
  ];

  @property() icon = "";
  @property() accelerator = "";
  @property({ type: Boolean, reflect: true }) disabled = false;

  protected override firstUpdated() {
    document.addEventListener("keydown", this.onAccelerator);
  }

  override disconnectedCallback() {
    document.removeEventListener("keydown", this.onAccelerator);
    super.disconnectedCallback();
  }

  private onAccelerator = (event: KeyboardEvent) => {
    if (!this.accelerator || this.disabled) return;
    const menu = this.closest("winui-menu-flyout");
    if (menu?.hidden) return;
    const barItem = this.closest("winui-menu-bar-item");
    if (barItem && !barItem.open) return;
    const presenter = this.parentElement;
    if (presenter?.classList.contains("submenu") && presenter.hidden) return;
    const parts = this.accelerator.split("+");
    if (
      event.ctrlKey !== parts.includes("Ctrl") ||
      event.altKey !== parts.includes("Alt") ||
      event.shiftKey !== parts.includes("Shift") ||
      event.metaKey !== parts.includes("Meta") ||
      event.key.toUpperCase() !== parts.at(-1)?.toUpperCase()
    )
      return;
    event.preventDefault();
    event.stopPropagation();
    this.invoke();
  };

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

  protected invoke() {
    this.dispatchEvent(new CustomEvent("invoke", { bubbles: true, composed: true }));
  }
}

/**
 * `winui-menu-flyout-separator`: the 1px rule a menu draws between groups.
 *
 * `MenuFlyoutSeparatorThemePadding` is -4,1,-4,1 around `MenuFlyoutSeparatorHeight` 1, so the
 * rule bleeds over the item's 4px margin to the presenter edge and the separator occupies 3px.
 * This host already spans the presenter width, so only the vertical half of that padding is
 * applied (MenuFlyout_themeresources.xaml:254,258,733).
 */
@customElement("winui-menu-flyout-separator")
export class WinUIMenuFlyoutSeparator extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        height: 1px;
        margin: 1px 0;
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
