import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";
import { showFlyout, hideFlyout } from "../internal/flyout.js";

/**
 * `winui-toggle-split-button`: a split button whose primary half holds a checked state.
 *
 * SplitButton.xaml declares it as `TargetType="controls:ToggleSplitButton" BasedOn=
 * "{StaticResource SplitButtonStyle}"`, so it keeps `SplitButtonPadding` 11,6,11,7 and the 35px
 * (SplitButtonSecondaryButtonSize) chevron half, and adds the checked accent fill.
 */
@customElement("winui-toggle-split-button")
export class WinUIToggleSplitButton extends WinUIElement {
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
      :host([checked]) .root {
        background: var(--winui-accent);
        border-color: transparent;
        color: var(--winui-accent-button-foreground);
      }
      :host([checked]) .secondary {
        border-inline-start-color: transparent;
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

  @property({ type: Boolean, reflect: true }) checked = false;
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
          aria-pressed=${this.checked}
          ?disabled=${this.disabled}
          @click=${() => this.toggle()}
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

  private toggle() {
    this.checked = !this.checked;
    this.emit("toggled");
  }

  private emit(name: string) {
    this.dispatchEvent(
      new CustomEvent(name, { detail: this.checked, bubbles: true, composed: true }),
    );
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-toggle-split-button": WinUIToggleSplitButton;
  }
}
