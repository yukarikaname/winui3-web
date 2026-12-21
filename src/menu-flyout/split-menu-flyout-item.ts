import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { WinUIMenuFlyoutItem } from "./menu-flyout.js";
import { iconMarkup } from "../internal/icons.js";

/** A command with separate primary action and 38px submenu button. */
@customElement("winui-split-menu-flyout-item")
export class WinUISplitMenuFlyoutItem extends WinUIMenuFlyoutItem {
  static override styles = [
    ...WinUIMenuFlyoutItem.styles,
    css`
      .row {
        display: flex;
        align-items: stretch;
        width: calc(100% - 8px);
        margin: 2px 4px;
      }
      .primary,
      .secondary {
        margin: 0;
        width: auto;
      }
      .primary {
        flex: 1;
        border-start-end-radius: 0;
        border-end-end-radius: 0;
      }
      .secondary {
        justify-content: center;
        flex: none;
        /* MenuFlyout_themeresources.xaml: SplitMenuFlyoutItemChevronButtonWidth. */
        width: 38px;
        padding: 0;
        border-start-start-radius: 0;
        border-end-start-radius: 0;
      }
      .secondary .icon {
        margin: 0;
        font-size: 12px;
      }
      .submenu[hidden] {
        display: none;
      }
      .submenu {
        position: absolute;
        inset-inline-start: 100%;
        top: -3px;
        z-index: 40;
        display: block;
        min-width: 96px;
        padding: 2px 0;
        border: 1px solid var(--winui-surface-stroke-flyout);
        border-radius: 8px;
        /* The submenu is a menu flyout of its own, so its presenter is the acrylic the
           menu flyout asks for (MenuFlyoutPresenterBackground, MenuFlyout_themeresources.xaml:40)
           -- the in-app tint recipe menu-flyout.ts already uses for the same reason. */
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

  @property() text = "";
  @property({ type: Boolean, reflect: true }) open = false;
  @property({ attribute: false })
  get items(): HTMLElement[] {
    return [...this.children].filter(
      (item): item is HTMLElement =>
        !item.hasAttribute("slot") &&
        (item.tagName.startsWith("WINUI-MENU-FLYOUT-") ||
          item.tagName === "WINUI-RADIO-MENU-FLYOUT-ITEM" ||
          item.tagName === "WINUI-TOGGLE-MENU-FLYOUT-ITEM" ||
          item.tagName === "WINUI-SPLIT-MENU-FLYOUT-ITEM"),
    );
  }
  set items(items: HTMLElement[]) {
    for (const item of this.items) item.remove();
    this.append(...items);
  }

  protected override render() {
    return html`
      <div class="row">
        <button
          type="button"
          class="primary"
          part="primary"
          ?disabled=${this.disabled}
          @click=${this.invoke}
        >
          ${
            this.icon
              ? html`<span class="icon" aria-hidden="true"
                  >${unsafeSVG(iconMarkup(this.icon))}</span
                >`
              : null
          }
          <span class="label">${this.text}<slot name="label"></slot></span>
          ${this.accelerator ? html`<span class="accelerator">${this.accelerator}</span>` : null}
        </button>
        <button
          type="button"
          class="secondary"
          part="secondary"
          aria-label=${this.text + " submenu"}
          aria-haspopup="menu"
          aria-expanded=${String(this.open)}
          ?disabled=${this.disabled}
          @click=${this.onSecondaryClick}
        >
          <span class="icon" aria-hidden="true">${unsafeSVG(iconMarkup("ChevronRight"))}</span>
        </button>
      </div>
      <div class="submenu" part="submenu" role="menu" ?hidden=${!this.open}><slot></slot></div>
    `;
  }

  protected override firstUpdated() {
    super.firstUpdated();
    this.addEventListener("keydown", this.onKeyDown);
    this.addEventListener("pointerenter", this.onPointerEnter);
    this.addEventListener("pointerleave", this.onPointerLeave);
    this.renderRoot
      .querySelector(".secondary")
      ?.addEventListener("pointerenter", this.onSecondaryEnter);
    document.addEventListener("pointermove", this.onDocumentPointerMove);
    document.addEventListener("pointerdown", this.onDocumentPointerDown);
  }

  override disconnectedCallback() {
    this.cancelOpenTimer();
    this.cancelCloseTimer();
    document.removeEventListener("pointermove", this.onDocumentPointerMove);
    document.removeEventListener("pointerdown", this.onDocumentPointerDown);
    super.disconnectedCallback();
  }

  private openedByHover = false;

  private closeTimer: number | null = null;
  private openTimer: number | null = null;

  private cancelOpenTimer() {
    if (this.openTimer === null) return;
    window.clearTimeout(this.openTimer);
    this.openTimer = null;
  }

  private scheduleOpen() {
    this.cancelOpenTimer();
    // DefaultMenuShowDelay also prevents a diagonal pointer crossing from opening a peer.
    this.openTimer = window.setTimeout(() => {
      this.openTimer = null;
      void this.openMenu();
    }, 400);
  }

  private cancelCloseTimer() {
    if (this.closeTimer === null) return;
    window.clearTimeout(this.closeTimer);
    this.closeTimer = null;
  }

  private scheduleClose() {
    this.cancelCloseTimer();
    // CascadingMenuHelper uses DefaultMenuShowDelay (400ms) for the close timer too.
    this.closeTimer = window.setTimeout(() => {
      this.closeTimer = null;
      this.closeMenu();
    }, 400);
  }

  private positionSubmenu() {
    const submenu = this.renderRoot.querySelector<HTMLElement>(".submenu");
    if (!submenu) return;
    const itemRect = this.getBoundingClientRect();
    const height = submenu.getBoundingClientRect().height;
    // GetPositionAndDirection keeps the presenter reachable instead of opening below the viewport.
    const desiredTop = Math.max(4, Math.min(itemRect.top - 3, window.innerHeight - height - 4));
    submenu.style.top = desiredTop - itemRect.top + "px";
  }

  protected override updated(changed: Map<PropertyKey, unknown>) {
    super.updated(changed);
    if (changed.has("open") && this.open) this.positionSubmenu();
  }

  private commands(): HTMLButtonElement[] {
    return this.items.flatMap((item) => {
      const button = item.shadowRoot?.querySelector<HTMLButtonElement>("button");
      return button && !button.disabled ? [button] : [];
    });
  }

  private closePeers() {
    const parent = this.parentElement;
    if (!parent) return;
    for (const sibling of parent.querySelectorAll<WinUISplitMenuFlyoutItem>(
      ":scope > winui-split-menu-flyout-item, :scope > winui-menu-flyout-sub-item",
    )) {
      if (sibling !== this) sibling.closeMenu();
    }
  }

  async openMenu(focus = false) {
    if (this.disabled) return;
    this.cancelOpenTimer();
    this.cancelCloseTimer();
    this.closePeers();
    this.open = true;
    if (!focus) return;
    await this.updateComplete;
    if (this.open) this.commands()[0]?.focus();
  }

  closeMenu(focusSecondary = false) {
    this.cancelOpenTimer();
    this.cancelCloseTimer();
    this.openedByHover = false;
    this.open = false;
    for (const item of this.items) {
      if ("closeMenu" in item && typeof item.closeMenu === "function") item.closeMenu();
    }
    if (focusSecondary) this.renderRoot.querySelector<HTMLButtonElement>(".secondary")?.focus();
  }

  protected override invoke() {
    if (this.disabled) return;
    super.invoke();
    this.closeMenu();
  }

  private onSecondaryClick = () => {
    if (this.open && !this.openedByHover) this.closeMenu();
    else {
      this.openedByHover = false;
      if (!this.open) void this.openMenu();
    }
  };

  private onPointerEnter = () => this.cancelCloseTimer();

  private onSecondaryEnter = () => {
    this.cancelCloseTimer();
    if (!this.open) {
      this.openedByHover = true;
      this.scheduleOpen();
    }
  };

  private onPointerLeave = (event: PointerEvent) => {
    this.cancelOpenTimer();
    const inside = (rect: DOMRect) =>
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom;
    const submenu = this.renderRoot.querySelector(".submenu")?.getBoundingClientRect();
    // MenuFlyoutSubItem_Partial.cpp keeps the popup open when the exit point is on either surface.
    if (inside(this.getBoundingClientRect()) || (submenu && inside(submenu))) return;
    this.scheduleClose();
  };

  private onDocumentPointerMove = (event: PointerEvent) => {
    const inside = event.composedPath().includes(this);
    if (!inside) this.cancelOpenTimer();
    if (inside && this.open) this.cancelCloseTimer();
  };

  private onDocumentPointerDown = (event: PointerEvent) => {
    if (!event.composedPath().includes(this)) this.closeMenu();
  };

  private onKeyDown = (event: KeyboardEvent) => {
    if (this.disabled) return;
    const primary = (this.renderRoot as ShadowRoot).activeElement?.classList.contains("primary");
    const secondary = (this.renderRoot as ShadowRoot).activeElement?.classList.contains(
      "secondary",
    );
    const rtl = this.dir === "rtl";
    if (
      primary &&
      (event.key === "ArrowDown" ||
        (!rtl && event.key === "ArrowRight") ||
        (rtl && event.key === "ArrowLeft"))
    ) {
      event.preventDefault();
      event.stopPropagation();
      this.renderRoot.querySelector<HTMLButtonElement>(".secondary")?.focus();
    } else if (
      secondary &&
      (event.key === "ArrowUp" ||
        (!rtl && event.key === "ArrowLeft") ||
        (rtl && event.key === "ArrowRight"))
    ) {
      event.preventDefault();
      event.stopPropagation();
      this.renderRoot.querySelector<HTMLButtonElement>(".primary")?.focus();
    } else if (secondary && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      event.stopPropagation();
      if (this.open) this.closeMenu();
      else void this.openMenu(true);
    } else if (event.key === "Escape" && this.open) {
      event.preventDefault();
      event.stopPropagation();
      this.closeMenu(true);
    }
  };
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-split-menu-flyout-item": WinUISplitMenuFlyoutItem;
  }
}
