import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { WinUIMenuFlyout } from "./../menu-flyout/menu-flyout.js";

/**
 * `winui-menu-bar`: a strip of top-level menus.
 *
 * MenuBar.xaml is a horizontal stack at least `MenuBarHeight` 40 tall; MenuBarItem.xaml gives an
 * item `MenuBarItemMargin` 4,4,4,4 and no border, and opens a MenuFlyout. The item's own padding
 * is not published, so 8,5,8,6 is this library's and said so here.
 *
 * MenuBarItem.cpp walks the bar with Left/Right, opens the focused menu with Down/Enter/Space,
 * and hands Escape to the flyout's popup. While one flyout is open, Left/Right closes it and
 * opens the neighbour, and hovering another item opens that item's flyout instead.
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

  @property({ attribute: false })
  get items(): WinUIMenuBarItem[] {
    return this.menuBarItems();
  }
  set items(items: WinUIMenuBarItem[]) {
    for (const item of this.menuBarItems()) item.remove();
    this.append(...items);
    this.syncTabStops();
  }

  private menuBarItems(): WinUIMenuBarItem[] {
    return [...this.children].filter(
      (item): item is WinUIMenuBarItem => item.tagName === "WINUI-MENU-BAR-ITEM",
    );
  }

  private syncTabStops() {
    const items = this.menuBarItems();
    const active = items.find((item) => item.open) ?? items[0];
    items.forEach((item) => {
      const button = item.renderRoot.querySelector<HTMLButtonElement>("button");
      if (button) button.tabIndex = item === active ? 0 : -1;
    });
  }

  private onPointerDown = (event: PointerEvent) => {
    if (event.composedPath().some((node) => node instanceof WinUIMenuBarItem && node.open)) return;
    for (const item of this.menuBarItems()) item.hideMenu();
    this.syncTabStops();
  };

  private onKeyDown = (event: KeyboardEvent) => {
    const items = this.menuBarItems();
    if (!items.length) return;
    const active = items.find((item) => item.open);
    const current =
      items.find((item) => item.contains(event.target as Node)) ??
      items.find((item) => item.open) ??
      items[0];
    const index = items.indexOf(current);
    /* Keydown reaches the bar from inside an open flyout too, which the source separates:
       MenuBarItem::OnPresenterKeyDown runs for the open presenter and
       MenuBarItem::OnMenuBarItemKeyDown runs for the bar button. */
    const fromMenu = event.composedPath().some((node) => node instanceof WinUIMenuFlyout);
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      /* MenuBarItem.cpp reverses Left/Right under FlowDirection=RightToLeft. */
      const delta = (event.key === "ArrowRight" ? 1 : -1) * (this.dir === "rtl" ? -1 : 1);
      const next = items[(index + delta + items.length) % items.length];
      /* OpenFlyoutFrom closes the flyout, focuses the neighbour and opens its flyout
         (MenuBarItem.cpp:295-320), which is what Left/Right do from an open menu. */
      for (const item of items) item.hideMenu();
      next.focusButton();
      if (fromMenu) next.showMenu();
      this.syncTabStops();
    } else if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      for (const item of items) item.hideMenu();
      (event.key === "Home" ? items[0] : items[items.length - 1]).focusButton();
      this.syncTabStops();
    } else if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
      /* Inside the flyout these keys belong to the command: up/down move the focus and
         Enter/Space invoke the item (MenuFlyoutKeyPressProcess.h:13-26,101-145). */
      if (fromMenu || event.altKey) return;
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

  @property() override title = "";
  @property({ type: Boolean, reflect: true }) open = false;
  @property({ attribute: false })
  get items(): HTMLElement[] {
    /* The implicit flyout (ensureFlyout) holds the items the framework's Items vector
       mirrors (MenuBarItem.cpp:57-60 appends the same item objects to it), so the
       collection reads from the flyout when one exists. */
    const scope: ParentNode = this.querySelector("winui-menu-flyout") ?? this;
    return [...scope.children].filter(
      (item): item is HTMLElement =>
        !item.hasAttribute("slot") &&
        (item.tagName.startsWith("WINUI-MENU-FLYOUT-") ||
          item.tagName === "WINUI-RADIO-MENU-FLYOUT-ITEM" ||
          item.tagName === "WINUI-TOGGLE-MENU-FLYOUT-ITEM"),
    );
  }
  set items(items: HTMLElement[]) {
    for (const item of this.items) item.remove();
    (this.querySelector("winui-menu-flyout") ?? this).append(...items);
  }

  protected override render() {
    return html`
      <button
        type="button"
        part="button"
        aria-haspopup="menu"
        aria-expanded=${this.open}
        @click=${() => (this.open ? this.hideMenu() : this.showMenu())}
      >
        ${this.title}<slot name="label"></slot>
      </button>
      <div class="drop" ?hidden=${!this.open}><slot></slot></div>
    `;
  }

  protected override firstUpdated() {
    this.ensureFlyout();
    this.addEventListener("keydown", this.onKeyDown);
    this.addEventListener("pointerenter", this.onPointerEnter);
    this.addEventListener("click", (event) => {
      if (!this.open) return;
      if (
        event
          .composedPath()
          .some(
            (node) =>
              node instanceof HTMLElement &&
              (node.tagName === "WINUI-MENU-FLYOUT-ITEM" ||
                node.tagName === "WINUI-RADIO-MENU-FLYOUT-ITEM" ||
                node.tagName === "WINUI-SPLIT-MENU-FLYOUT-ITEM"),
          )
      )
        this.hideMenu();
    });
  }

  async openMenu() {
    this.open = true;
    const flyout = this.querySelector<HTMLElement & { hidden: boolean }>("winui-menu-flyout");
    if (flyout) flyout.hidden = false;
    await this.updateComplete;
    // A rapid hover/keyboard switch can close this item before Lit resolves the update.
    if (!this.open) return;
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

  /** MenuBarItem.cpp:55-62 builds a MenuBarItemFlyout from the item's Items and places
      it Bottom -- MenuFlyoutItems written directly under a MenuBarItem, the pattern the
      gallery's own XAML uses (MenuBarPage.xaml:14-31), get the flyout the framework
      creates for them. Without it the item opens an empty drop: the gallery's MenuBar
      page rendered its items bare and no menu ever appeared. */
  private ensureFlyout() {
    if (this.querySelector("winui-menu-flyout")) return;
    const flyout = document.createElement("winui-menu-flyout");
    for (const child of [...this.children]) {
      if (
        child.tagName.startsWith("WINUI-MENU-FLYOUT-") ||
        child.tagName === "WINUI-RADIO-MENU-FLYOUT-ITEM" ||
        child.tagName === "WINUI-TOGGLE-MENU-FLYOUT-ITEM"
      ) {
        flyout.append(child);
      }
    }
    if (flyout.children.length) this.append(flyout);
  }

  focusButton() {
    this.renderRoot.querySelector<HTMLButtonElement>("button")?.focus();
  }

  private menuButtons(): HTMLButtonElement[] {
    return [
      ...this.querySelectorAll(
        "winui-menu-flyout-item, winui-menu-flyout-sub-item, winui-radio-menu-flyout-item, winui-toggle-menu-flyout-item, winui-split-menu-flyout-item",
      ),
    ].flatMap((item) => {
      const button = item.shadowRoot?.querySelector("button");
      return button ? [button] : [];
    });
  }

  /** With a flyout open in the bar, another item's flyout opens on hover
      (MenuBarItem::OnMenuBarItemPointerEntered, MenuBarItem.cpp:130-141). */
  private onPointerEnter = () => {
    const bar = this.closest<WinUIMenuBar>("winui-menu-bar");
    if (!bar || this.open) return;
    const items = [...bar.querySelectorAll<WinUIMenuBarItem>("winui-menu-bar-item")];
    if (!items.some((item) => item.open)) return;
    for (const item of items) item.hideMenu();
    this.showMenu();
  };

  /** Escape belongs to the popup, which closes the flyout and returns the focus
      (KeyPress::MenuFlyoutPresenter leaves Escape to the popup, MenuFlyoutKeyPressProcess.h:34-46). */
  private onKeyDown = (event: KeyboardEvent) => {
    if (!this.open || event.key !== "Escape") return;
    event.preventDefault();
    event.stopPropagation();
    this.hideMenu();
    this.focusButton();
  };
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-menu-bar": WinUIMenuBar;
    "winui-menu-bar-item": WinUIMenuBarItem;
  }
}
