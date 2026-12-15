import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";
import { showFlyout, hideFlyout } from "../internal/flyout.js";

/**
 * `winui-split-button`: a primary action with a secondary chevron that opens a menu.
 *
 * SplitButton_themeresources.xaml: `SplitButtonPadding` 11,6,11,7 for the primary half and a
 * `SplitButtonSecondaryButtonSize` of 35 for the chevron half, both inside the button's 4px
 * corner. The secondary half takes the pressed and pointer-over fills only, which is why it is
 * a separate borderless button.
 */
@customElement("winui-split-button")
export class WinUISplitButton extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
      }
      .root {
        display: inline-flex;
        align-items: stretch;
        min-height: 32px;
        border: 1px solid var(--winui-control-stroke-default);
        border-bottom-color: var(--winui-control-stroke-secondary);
        border-radius: 4px;
        background: var(--winui-button-background);
        color: var(--winui-button-foreground);
        transition: background var(--winui-duration-faster) var(--winui-ease-standard);
      }
      .primary {
        display: inline-flex;
        align-items: center;
        padding: 6px 11px 7px;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        cursor: default;
      }
      .secondary {
        display: grid;
        place-items: center;
        width: 35px;
        border: 0;
        border-inline-start: 1px solid var(--winui-control-stroke-default);
        background: transparent;
        color: inherit;
        font-size: 8px;
        cursor: default;
      }
      .primary:hover,
      .secondary:hover {
        background: var(--winui-button-background-hover);
      }
      .primary:active,
      .secondary:active {
        background: var(--winui-button-background-pressed);
      }
      :host([disabled]) .root {
        background: var(--winui-button-background-disabled);
        color: var(--winui-button-foreground-disabled);
      }
      :host([disabled]) button {
        pointer-events: none;
      }
    `,
  ];

  @property({ attribute: false }) flyout:
    (HTMLElement & { show?: (anchor: Element) => void }) | null = null;
  @property({ type: Boolean, reflect: true }) expanded = false;
  @property({ type: Boolean, reflect: true }) disabled = false;
  private ownsFlyout = false;

  protected override firstUpdated() {
    if (this.flyout && (!this.flyout.isConnected || this.flyout.parentElement === this)) {
      document.body.append(this.flyout);
      this.ownsFlyout = true;
    }
  }

  override disconnectedCallback() {
    if (this.ownsFlyout) this.flyout?.remove();
    this.ownsFlyout = false;
    super.disconnectedCallback();
  }

  private toggleFlyout() {
    this.expanded = !this.expanded;
    if (!this.flyout) return;
    if (this.expanded) void showFlyout(this.flyout, this);
    else hideFlyout(this.flyout);
  }

  protected override render() {
    return html`
      <div class="root" part="root">
        <button
          class="primary"
          part="primary"
          ?disabled=${this.disabled}
          @click=${() => this.emit("invoke")}
        >
          <slot></slot>
        </button>
        <button
          class="secondary"
          part="secondary"
          aria-haspopup="menu"
          aria-expanded=${this.expanded}
          ?disabled=${this.disabled}
          @click=${this.onExpand}
        >
          <span class="icon" aria-hidden="true">${unsafeSVG(iconMarkup("ChevronDown"))}</span>
        </button>
      </div>
    `;
  }

  private onExpand = () => {
    this.toggleFlyout();
    this.emit("expand");
  };

  private emit(name: string) {
    this.dispatchEvent(new CustomEvent(name, { bubbles: true, composed: true }));
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-split-button": WinUISplitButton;
  }
}
