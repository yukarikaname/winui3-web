import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { onChildrenChange } from "../internal/children.js";
import "./../command-bar/command-bar.js";

/**
 * `winui-command-bar-flyout`: the small command surface a right-click opens.
 *
 * A CommandBarFlyout is a FlyoutPresenter holding a CommandBar. Its presenter has no padding
 * (CommandBarOverflowPresenterBorderPadding 0) and the in-app acrylic background.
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
        /* CommandBarOverflowPresenterBorderPadding is 0 and its background is acrylic. */
        padding: 0;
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
        box-sizing: border-box;
      }
      :host([hidden]) {
        display: none;
      }
    `,
  ];

  @property() key = "";

  @property({ attribute: false })
  get primaryCommands(): HTMLElement[] {
    return [...this.children].filter((item): item is HTMLElement => !item.getAttribute("slot"));
  }
  set primaryCommands(items: HTMLElement[]) {
    this.replaceCommands(items, false);
  }

  @property({ attribute: false })
  get secondaryCommands(): HTMLElement[] {
    return [...this.querySelectorAll<HTMLElement>(':scope > [slot="secondary"]')];
  }
  set secondaryCommands(items: HTMLElement[]) {
    this.replaceCommands(items, true);
  }

  private replaceCommands(items: HTMLElement[], secondary: boolean) {
    for (const item of secondary ? this.secondaryCommands : this.primaryCommands) item.remove();
    for (const item of items) {
      if (secondary) item.setAttribute("slot", "secondary");
      else item.removeAttribute("slot");
      this.append(item);
    }
    this.syncCommands();
    this.requestUpdate();
  }

  /** FlyoutPlacementMode: Auto, Bottom, Top, Left, Right or Full. */
  @property() placement = "auto";

  @property({ type: Boolean, reflect: true }) override hidden = true;

  /** Show beside an element, then keep the surface inside the viewport. */
  async show(anchor: Element) {
    this.hidden = false;
    await this.updateComplete;
    const rect = anchor.getBoundingClientRect();
    const size = this.getBoundingClientRect();
    const placement = this.placement.toLowerCase().replace(/[\s_-]/g, "");
    let top = rect.bottom + 4;
    let left = rect.left;
    if (placement === "top" || placement.startsWith("topedge")) {
      top = rect.top - size.height - 4;
    } else if (placement === "right" || placement.startsWith("rightedge")) {
      top = rect.top;
      left = rect.right + 4;
    } else if (placement === "left" || placement.startsWith("leftedge")) {
      top = rect.top;
      left = rect.left - size.width - 4;
    } else if (placement === "full") {
      top = 0;
      left = 0;
      this.style.width = window.innerWidth + "px";
      this.style.height = window.innerHeight + "px";
    }
    this.style.top = Math.max(4, Math.min(top, window.innerHeight - size.height - 4)) + "px";
    this.style.left = Math.max(4, Math.min(left, window.innerWidth - size.width - 4)) + "px";
  }

  hide() {
    this.hidden = true;
  }

  protected override firstUpdated() {
    this.syncCommands();
    onChildrenChange(this, () => this.syncCommands());
  }

  private syncCommands() {
    for (const item of this.querySelectorAll<HTMLElement>(
      "winui-app-bar-button, winui-app-bar-toggle-button",
    )) {
      item.setAttribute("compact", "");
    }
  }

  protected override render() {
    return html`<winui-command-bar>
      <slot></slot>
      <slot name="secondary" slot="secondary"></slot>
    </winui-command-bar>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-command-bar-flyout": WinUICommandBarFlyout;
  }
}
