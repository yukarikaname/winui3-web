import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import "./../menu-flyout/menu-flyout.js";

/**
 * `winui-menu-bar`: a strip of top-level menus.
 *
 * MenuBar.xaml is a horizontal stack at least `MenuBarHeight` 40 tall; MenuBarItem.xaml gives an
 * item `MenuBarItemMargin` 4,4,4,4 and no border, and opens a MenuFlyout. The item's own padding
 * is not published, so 8,5,8,6 is this library's and said so here.
 *
 * MenuBar.cpp walks the bar with Left/Right, opens the focused menu with Down/Enter/Space, and
 * Escape closes it and returns focus to the item.
 */
@customElement("winui-menu-bar")
export class WinUIMenuBar extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: flex;
        align-items: stretch;
        min-height: 40px;
        background: transparent;
      }
    `,
  ];

  protected override render() {
    return html`<slot></slot>`;
  }

  protected override firstUpdated() {
    this.setAttribute("role", "menubar");
    this.addEventListener("keydown", this.onKeyDown);
    document.addEventListener("pointerdown", this.onPointerDown);
    this.syncTabStops();
  }

  override disconnectedCallback() {
    document.removeEventListener("pointerdown", this.onPointerDown);
    super.disconnectedCallback();
  }

  private items(): WinUIMenuBarItem[] {
    return [...this.querySelectorAll<WinUIMenuBarItem>("winui-menu-bar-item")];
  }

  private syncTabStops() {
    const items = this.items();
    const active = items.find((item) => item.open) ?? items[0];
    items.forEach((item) => {
      const button = item.renderRoot.querySelector<HTMLButtonElement>("button");
      if (button) button.tabIndex = item === active ? 0 : -1;
    });
  }

  private onPointerDown = (event: PointerEvent) => {
    if (event.composedPath().some((node) => node instanceof WinUIMenuBarItem && node.open)) return;
    for (const item of this.items()) item.hideMenu();
    this.syncTabStops();
  };

  private onKeyDown = (event: KeyboardEvent) => {
    const items = this.items();
    if (!items.length) return;
    const active = items.find((item) => item.open);
    const current =
      items.find((item) => item.contains(event.target as Node)) ??
      items.find((item) => item.open) ??
      items[0];
    const index = items.indexOf(current);
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      const delta = event.key === "ArrowRight" ? 1 : -1;
      const next = items[(index + delta + items.length) % items.length];
      for (const item of items) item.hideMenu();
      next.focusButton();
      this.syncTabStops();
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      for (const item of items) item.hideMenu();
      (event.key === "Home" ? items[0] : items[items.length - 1]).focusButton();
      this.syncTabStops();
    } else if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (active && active !== current) active.hideMenu();
      current.showMenu();
      this.syncTabStops();
    } else if (event.key === "Escape") {
      const open = items.find((item) => item.open);
      if (!open) return;
      event.preventDefault();
      open.hideMenu();
      open.focusButton();
      this.syncTabStops();
    }
  };
}

/** One top-level menu. It opens the `winui-menu-flyout` in its default slot. */
@customElement("winui-menu-bar-item")
export class WinUIMenuBarItem extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        position: relative;
        display: inline-flex;
      }
      button {
        margin: 4px;
        padding: 5px 8px 6px;
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: var(--winui-text-primary);
        font: inherit;
        cursor: default;
      }
      button:hover {
        background: var(--winui-subtle-fill-secondary);
      }
      button[aria-expanded="true"] {
        background: var(--winui-subtle-fill-secondary);
      }
      .drop {
        position: absolute;
        top: calc(100% + 4px);
        inset-inline-start: 0;
        z-index: 30;
      }
    `,
  ];

  @property({ type: Boolean, reflect: true }) open = false;

  protected override render() {
    return html`
      <button
        type="button"
        part="button"
        aria-haspopup="menu"
        aria-expanded=${this.open}
        @click=${() => (this.open ? this.hideMenu() : this.showMenu())}
      >
        <slot name="label"></slot>
      </button>
      <div class="drop" ?hidden=${!this.open}><slot></slot></div>
    `;
  }

  protected override firstUpdated() {
    this.addEventListener("keydown", this.onKeyDown);
    this.addEventListener("click", (event) => {
      if (!this.open) return;
      if ((event.target as HTMLElement).closest("winui-menu-flyout-item")) this.hideMenu();
    });
  }

  async openMenu() {
    this.open = true;
    const flyout = this.querySelector<HTMLElement & { hidden: boolean }>("winui-menu-flyout");
    if (flyout) flyout.hidden = false;
    await this.updateComplete;
    this.menuButtons()[0]?.focus();
  }

  showMenu() {
    this.openMenu();
  }

  hideMenu() {
    this.open = false;
    const flyout = this.querySelector<HTMLElement & { hidden: boolean }>("winui-menu-flyout");
    if (flyout) flyout.hidden = true;
  }

  focusButton() {
    this.renderRoot.querySelector<HTMLButtonElement>("button")?.focus();
  }

  private menuButtons(): HTMLButtonElement[] {
    return [...this.querySelectorAll("winui-menu-flyout-item")].flatMap((item) => {
      const button = item.shadowRoot?.querySelector("button");
      return button ? [button] : [];
    });
  }

  private onKeyDown = (event: KeyboardEvent) => {
    if (!this.open) return;
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      this.hideMenu();
      this.focusButton();
      return;
    }
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.stopPropagation();
    const buttons = this.menuButtons();
    if (!buttons.length) return;
    event.preventDefault();
    const index = buttons.findIndex((button) => button === document.activeElement);
    const delta = event.key === "ArrowDown" ? 1 : -1;
    buttons[(index + delta + buttons.length) % buttons.length].focus();
  };
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-menu-bar": WinUIMenuBar;
    "winui-menu-bar-item": WinUIMenuBarItem;
  }
}
