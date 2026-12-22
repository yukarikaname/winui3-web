import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";

/**
 * `winui-app-bar-toggle-button`: an app bar button that stays checked.
 *
 * Same geometry as `winui-app-bar-button`: 68 wide over a 64-tall ContentRoot
 * (AppBarToggleButton_themeresources.xaml:221, :474; `AppBarThemeMinHeight`,
 * CommandBar_themeresources.xaml:71), 16px icon at margin 0,16,0,2 (:484), 12px label at
 * margin 2,0,2,8 (:204, :487). The checked fill aliases to AccentFillColorDefaultBrush with
 * TextOnAccentFillColorPrimary on top (:9, :22), painted on the InnerBorder like every other
 * state (:341).
 */
@customElement("winui-app-bar-toggle-button")
export class WinUIAppBarToggleButton extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
      }
      button {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-start;
        width: 68px;
        min-height: 64px;
        border: 0;
        padding: 0; /* the UA button padding (1px 6px) would offset the icon and label */
        background: transparent;
        color: var(--winui-text-primary);
        font: inherit;
        cursor: default;
      }
      /* Every fill paints on AppBarToggleButtonInnerBorder (margin 2,6,2,6, :469) with an 83ms
         BrushTransition. Deviation: Checked also draws a 1px AccentControlElevationBorderBrush
         border (:342, thickness :200) and Checked+PointerOver uses AccentFillColorSecondary
         (:10); the port has neither token yet, so the checked pill keeps the flat accent. */
      button::before {
        content: "";
        position: absolute;
        inset: 6px 2px;
        border-radius: 4px;
        transition: background var(--winui-duration-faster) var(--winui-ease-standard);
      }
      button:hover::before {
        background: var(--winui-subtle-fill-secondary);
      }
      button:active::before {
        background: var(--winui-subtle-fill-tertiary);
      }
      :host([checked]) button::before {
        background: var(--winui-accent);
      }
      :host([checked]) button {
        color: var(--winui-accent-button-foreground);
      }
      .icon {
        position: relative;
        margin: 16px 0 2px;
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
        position: relative;
        margin: 0 2px 8px;
        font-size: 12px;
        line-height: 16px;
        text-align: center;
      }
      :host(:not([label-position="right"])) .label {
        max-width: 64px;
        overflow-wrap: break-word;
      }
      /* LabelOnRight: Width goes Auto, the box drops to 48, icon margin 12,16,0,10 (:248) and
         the left-aligned label 8,16,12,10 (:205, :263). */
      :host([label-position="right"]) button {
        flex-direction: row;
        align-items: flex-start;
        width: auto;
        min-height: 48px;
      }
      :host([label-position="right"]) .icon {
        margin: 16px 0 10px 12px;
      }
      :host([label-position="right"]) .label {
        margin: 16px 12px 10px 8px;
        max-width: none;
        text-align: left;
      }
      /* Compact: the label hides and the pill's margin becomes 2,6,2,22 (:237); the box stays
         64 tall because the state never touches MinHeight. */
      :host([compact]) button::before {
        inset: 6px 2px 22px;
      }
      :host([compact]) .label {
        display: none;
      }
      /* The CommandBarFlyout toggle template mirrors the button's (CommandBarFlyout_themeresources
         .xaml:328): icon-only, at least 40 wide (ContentRoot MinWidth, :501) and as tall as
         the 40px row, hover pill inset 2 (:496, :107). */
      :host([in-flyout]) button {
        width: auto;
        min-width: 40px;
        min-height: 40px;
        align-items: center;
        justify-content: center;
      }
      :host([in-flyout]) .icon {
        margin: 0;
      }
      :host([in-flyout]) .label {
        display: none;
      }
      :host([in-flyout]) button::before {
        inset: 2px;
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
  /** The CommandBarFlyout hosts its own button template: icon-only, at least 40 wide. */
  @property({ type: Boolean, reflect: true, attribute: "in-flyout" }) inFlyout = false;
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
