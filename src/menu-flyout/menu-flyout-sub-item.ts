import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";

/** A MenuFlyoutItemBase that owns a nested MenuFlyoutPresenter. */
@customElement("winui-menu-flyout-sub-item")
export class WinUIMenuFlyoutSubItem extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        position: relative;
        display: flow-root;
      }
      button {
        display: flex;
        align-items: center;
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
      button:hover,
      button[aria-expanded="true"] {
        background: var(--winui-subtle-fill-secondary);
      }
      button:disabled {
        color: var(--winui-text-disabled);
        pointer-events: none;
      }
      .label {
        flex: 1;
        min-width: 0;
        overflow: hidden;
        white-space: nowrap;
      }
      .chevron {
        margin-inline-start: 24px;
        font-size: 12px;
      }
      .submenu[hidden] {
        display: none;
      }
      .submenu {
        position: absolute;
        inset-inline-start: 100%;
        /* The parent presenter's 2px padding and 1px border align the first rows. */
        top: -3px;
        z-index: 40;
        display: block;
        min-width: 96px;
        min-height: 32px;
        padding: 2px 0;
        border: 1px solid var(--winui-surface-stroke-flyout);
        border-radius: 8px;
        background: color-mix(
          in srgb,
          var(--winui-acrylic-inapp-tint) calc(var(--winui-acrylic-inapp-luminosity) * 100%),
          transparent
        );
        -webkit-backdrop-filter: blur(var(--winui-acrylic-blur)) saturate(1.1);
        backdrop-filter: blur(var(--winui-acrylic-blur)) saturate(1.1);
        box-shadow: 0 8px 16px rgba(0, 0, 0, 0.14);
      }
      @media (pointer: coarse) {
        .submenu {
          min-width: 240px;
        }
      }
    `,
  ];

  @property() text = "";
  @property({ type: Boolean, reflect: true }) open = false;
  @property({ type: Boolean, reflect: true }) disabled = false;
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
      <button
        type="button"
        part="button"
        role="menuitem"
        aria-haspopup="menu"
        aria-expanded=${String(this.open)}
        ?disabled=${this.disabled}
        @click=${this.onClick}
      >
        <span class="label">${this.text}<slot name="label"></slot></span>
        <span class="chevron icon" aria-hidden="true"
          >${unsafeSVG(iconMarkup("ChevronRight"))}</span
        >
      </button>
      <div class="submenu" part="submenu" role="menu" ?hidden=${!this.open}><slot></slot></div>
    `;
  }

  protected override firstUpdated() {
    this.addEventListener("keydown", this.onKeyDown);
    this.addEventListener("pointerenter", this.onPointerEnter);
    this.addEventListener("pointerenter", this.onPointerEnter);
    this.addEventListener("pointerleave", this.onPointerLeave);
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
    for (const sibling of parent.querySelectorAll<WinUIMenuFlyoutSubItem>(
      ":scope > winui-menu-flyout-sub-item, :scope > winui-split-menu-flyout-item",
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

  closeMenu(focus = false) {
    this.cancelOpenTimer();
    this.cancelCloseTimer();
    this.open = false;
    for (const item of this.items) {
      if (item instanceof WinUIMenuFlyoutSubItem) item.closeMenu();
    }
    if (focus) this.renderRoot.querySelector<HTMLButtonElement>("button")?.focus();
  }

  private onClick = () => {
    if (!this.open) void this.openMenu();
  };

  private onPointerEnter = () => {
    this.cancelCloseTimer();
    if (!this.open) this.scheduleOpen();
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
    if (
      this.disabled ||
      event.key === "ArrowUp" ||
      event.key === "ArrowDown" ||
      event.key === "Tab"
    )
      return;
    const rtl = this.dir === "rtl";
    const openKey = rtl ? "ArrowLeft" : "ArrowRight";
    const closeKey = rtl ? "ArrowRight" : "ArrowLeft";
    if (event.key === openKey || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      event.stopPropagation();
      void this.openMenu(true);
    } else if (event.key === closeKey || event.key === "Escape") {
      if (!this.open) return;
      event.preventDefault();
      event.stopPropagation();
      this.closeMenu(true);
    }
  };
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-menu-flyout-sub-item": WinUIMenuFlyoutSubItem;
  }
}
