import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";
import { showFlyout } from "../internal/flyout.js";

/**
 * `winui-app-bar-button`: an icon with a label underneath, as a CommandBar lays it out.
 *
 * AppBarButton_themeresources.xaml: the content root is `AppBarThemeMinHeight` (56) tall, the
 * icon is 16px (`ContentViewbox.Height`), and the label is `AppBarButtonLabelFontSize` 12. The
 * horizontal inset follows the overflow label's 12px margin; a bar sizes the width.
 */
@customElement("winui-app-bar-button")
export class WinUIAppBarButton extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
      }
      :host([label-position="right"]) button {
        flex-direction: row;
        gap: 8px;
        min-height: 48px;
        padding: 4px 12px;
      }
      :host([label-position="right"]) .icon {
        margin: 16px 0 10px 12px;
      }
      :host([label-position="right"]) .label {
        margin: 16px 12px 10px 8px;
      }
      :host([compact]) button {
        flex-direction: row;
        gap: 0;
        min-height: 48px;
        padding: 4px 8px;
      }
      :host([compact]) .label {
        display: none;
      }
      button {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 4px;
        min-height: 64px;
        padding: 4px 12px;
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: var(--winui-text-primary);
        font: inherit;
        cursor: default;
        /* AppBarButton_themeresources.xaml: BrushTransition 83ms on the button border. */
        transition: background var(--winui-duration-faster) var(--winui-ease-standard);
      }
      button:hover {
        background: var(--winui-subtle-fill-secondary);
      }
      button:active {
        background: var(--winui-subtle-fill-tertiary);
      }
      .icon {
        font-size: 16px;
      }
      img.icon {
        width: 16px;
        height: 16px;
        object-fit: contain;
      }
      .glyph {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 16px;
        height: 16px;
        line-height: 16px;
      }
      .label {
        font-size: 12px;
        line-height: 16px;
        white-space: nowrap;
      }
      :host([disabled]) button,
      button:disabled {
        color: var(--winui-text-disabled);
        pointer-events: none;
      }
    `,
  ];

  @property() icon = "";
  /** FontIcon glyph content, used when the sample passes an IconElement rather than a symbol. */
  @property({ attribute: "icon-glyph" }) iconGlyph = "";
  /** BitmapIcon source, likewise. */
  @property({ attribute: "icon-src" }) iconSrc = "";
  /** CommandBarDefaultLabelPosition: Right puts the label beside the icon. */
  @property({ attribute: "label-position" }) labelPosition = "";
  @property() label = "";
  @property({ attribute: false }) command: {
    execute: (parameter?: unknown) => void;
    canExecute?: (parameter?: unknown) => boolean;
    addEventListener?: (type: string, listener: () => void) => void;
    removeEventListener?: (type: string, listener: () => void) => void;
  } | null = null;
  @property({ attribute: false }) commandParameter: unknown = null;
  @property({ attribute: false }) flyout:
    (HTMLElement & { show?: (anchor: Element) => void }) | null = null;
  @property({ type: Boolean, attribute: "is-compact" })
  get isCompact() {
    return this.compact;
  }
  set isCompact(value: boolean) {
    this.compact = value;
  }
  @property({ type: Boolean, reflect: true }) compact = false;
  @property({ type: Boolean, reflect: true }) disabled = false;
  private ownsFlyout = false;

  protected override firstUpdated() {
    if (this.flyout && (!this.flyout.isConnected || this.flyout.parentElement === this)) {
      document.body.append(this.flyout);
      this.ownsFlyout = true;
    }
  }

  protected override render() {
    return html`
      <button type="button" part="button" ?disabled=${this.isDisabled()} @click=${this.invoke}>
        ${
          this.iconSrc
            ? html`<img class="icon" src=${this.iconSrc} alt="" />`
            : this.iconGlyph
              ? html`<span class="icon glyph" aria-hidden="true">${this.iconGlyph}</span>`
              : html`<span class="icon" aria-hidden="true"
                  >${unsafeSVG(iconMarkup(this.icon))}</span
                >`
        }
        <span class="label">${this.label}</span>
      </button>
    `;
  }

  protected override updated(changed: Map<PropertyKey, unknown>) {
    if (!changed.has("command")) return;
    const previous = changed.get("command") as typeof this.command;
    previous?.removeEventListener?.("can-execute-change", this.onCanExecuteChange);
    this.command?.addEventListener?.("can-execute-change", this.onCanExecuteChange);
  }

  override disconnectedCallback() {
    this.command?.removeEventListener?.("can-execute-change", this.onCanExecuteChange);
    if (this.ownsFlyout) this.flyout?.remove();
    this.ownsFlyout = false;
    super.disconnectedCallback();
  }

  private onCanExecuteChange = () => this.requestUpdate();

  private isDisabled() {
    return this.disabled || this.command?.canExecute?.(this.commandParameter) === false;
  }

  private invoke() {
    if (this.flyout) {
      void showFlyout(this.flyout, this);
    }
    this.command?.execute(this.commandParameter);
    this.dispatchEvent(new CustomEvent("invoke", { bubbles: true, composed: true }));
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-app-bar-button": WinUIAppBarButton;
  }
}
