import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";
import { showFlyout, hideFlyout } from "../internal/flyout.js";

/**
 * `winui-drop-down-button`: a button whose chevron opens a menu.
 *
 * DropDownButton.xaml keeps the button's surface and adds a 12x12 chevron in its own column
 * with an 8px lead (`ChevronIcon` Margin 8,0,0,0); the glyph is the 8px E96E fallback. The
 * button part of the click is the page's to handle: this control only reports `invoke`.
 */
@customElement("winui-drop-down-button")
export class WinUIDropDownButton extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
      }
      button {
        display: inline-flex;
        align-items: center;
        min-height: 32px;
        padding: 5px 11px 6px;
        border: 1px solid var(--winui-control-stroke-default);
        border-bottom-color: var(--winui-control-stroke-secondary);
        border-radius: 4px;
        background: var(--winui-button-background);
        color: var(--winui-button-foreground);
        font: inherit;
        cursor: default;
        transition: background var(--winui-duration-faster) var(--winui-ease-standard);
      }
      button:hover {
        background: var(--winui-button-background-hover);
      }
      button:active {
        background: var(--winui-button-background-pressed);
      }
      :host([disabled]) button {
        background: var(--winui-button-background-disabled);
        color: var(--winui-button-foreground-disabled);
        pointer-events: none;
      }
      .chevron {
        width: 12px;
        height: 12px;
        margin-inline-start: 8px;
        font-size: 8px;
        transition: transform var(--winui-duration-fast) var(--winui-ease-standard);
      }
      :host([expanded]) .chevron {
        transform: rotate(180deg);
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
      <button
        type="button"
        part="button"
        aria-haspopup="menu"
        aria-expanded=${this.expanded}
        ?disabled=${this.disabled}
        @click=${this.invoke}
      >
        <slot></slot>
        <span class="chevron icon" aria-hidden="true">${unsafeSVG(iconMarkup("ChevronDown"))}</span>
      </button>
    `;
  }

  private invoke() {
    this.toggleFlyout();
    this.dispatchEvent(new CustomEvent("invoke", { bubbles: true, composed: true }));
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-drop-down-button": WinUIDropDownButton;
  }
}
