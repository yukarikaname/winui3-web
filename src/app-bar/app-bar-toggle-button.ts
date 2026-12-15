import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";

/**
 * `winui-app-bar-toggle-button`: an app bar button that stays checked.
 *
 * Same metrics as `winui-app-bar-button` (AppBarThemeMinHeight 56, 16px icon,
 * AppBarButtonLabelFontSize 12) plus the checked fill, which
 * AppBarToggleButton_themeresources.xaml aliases to AccentFillColorDefaultBrush with
 * TextOnAccentFillColorPrimary on top.
 */
@customElement("winui-app-bar-toggle-button")
export class WinUIAppBarToggleButton extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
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
        /* AppBarToggleButton_themeresources.xaml: BrushTransition 83ms. */
        transition: background var(--winui-duration-faster) var(--winui-ease-standard);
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
      button:hover {
        background: var(--winui-subtle-fill-secondary);
      }
      :host([checked]) button {
        background: var(--winui-accent);
        color: var(--winui-accent-button-foreground);
      }
      .icon {
        font-size: 16px;
      }
      .label {
        font-size: 12px;
        line-height: 16px;
        white-space: nowrap;
      }
      :host([disabled]) button {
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
  @property({ type: Boolean, reflect: true }) checked = false;
  @property({ type: Boolean, attribute: "is-three-state" }) isThreeState = false;
  @property({ type: Boolean, reflect: true }) indeterminate = false;
  @property({ type: Boolean, reflect: true }) compact = false;
  @property({ type: Boolean, reflect: true }) disabled = false;

  protected override render() {
    return html`
      <button
        type="button"
        part="button"
        aria-pressed=${this.indeterminate ? "mixed" : this.checked}
        ?disabled=${this.disabled}
        @click=${this.toggle}
      >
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

  protected override willUpdate(changed: Map<PropertyKey, unknown>) {
    if (changed.has("checked") && this.checked) this.indeterminate = false;
    if (changed.has("indeterminate") && this.indeterminate) this.checked = false;
  }

  private toggle() {
    // ToggleButton::OnToggle: Unchecked -> Checked -> Indeterminate -> Unchecked.
    if (this.indeterminate) {
      this.indeterminate = false;
      this.checked = false;
    } else if (this.checked && this.isThreeState) {
      this.checked = false;
      this.indeterminate = true;
    } else {
      this.checked = !this.checked;
    }
    const state = this.indeterminate ? null : this.checked;
    this.dispatchEvent(
      new CustomEvent("toggled", { detail: state, bubbles: true, composed: true }),
    );
    this.dispatchEvent(
      new CustomEvent(
        this.indeterminate ? "indeterminate" : this.checked ? "checked" : "unchecked",
        {
          bubbles: true,
          composed: true,
        },
      ),
    );
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-app-bar-toggle-button": WinUIAppBarToggleButton;
  }
}
