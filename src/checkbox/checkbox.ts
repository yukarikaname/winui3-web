import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { resetStyles } from "../internal/base.js";
import { WinUIFormElement } from "../internal/form.js";
import { iconMarkup } from "../internal/icons.js";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { generatedStyles } from "./check-box.generated.js";

/** `winui-checkbox`: a 20px box, the accent when checked, the label beside it. */
@customElement("winui-checkbox")
export class WinUICheckBox extends WinUIFormElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        gap: 8px;
        min-height: 32px;
        cursor: pointer;
        justify-content: flex-start;
        padding: 0;
      }
      .box {
        width: 20px;
        height: 20px;
        /* CheckBoxBorderThemeThickness is 2 in every dictionary (generic.xaml:30,2812,3955),
           the stroke of the 20px NormalRectangle (:7115). Its stroke centres on the edge, so
           the gallery's ring also bleeds a pixel outside the 20px slot and leaves an 18px
           fill; the port keeps the 20px box and the centred placement, trading those two
           pixels of fill for a layout nothing else shifts. Checked, the stroke animates to
           CheckBoxCheckedStrokeThickness -- 0 outside HighContrast, 2 inside (:31,2813,3956)
           -- which the forced-colors border below carries. */
        border: 2px solid;
        border-radius: 4px;
        display: grid;
        place-items: center;
        flex: none;
        transition:
          background var(--winui-duration-faster) var(--winui-ease-standard),
          border-color var(--winui-duration-faster) var(--winui-ease-standard),
          color var(--winui-duration-faster) var(--winui-ease-standard);
      }
      .box > * {
        grid-area: 1 / 1;
      }
      /* CheckBoxCheckedGlyph is E73E and CheckBoxIndeterminateGlyph E9AE, both at
         CheckBoxGlyphSize 12; the outlines come from the Segoe table. */
      .box svg {
        width: 12px;
        height: 12px;
        display: none;
      }
      /* The glyph spans sit in the grid always; the SVG inside them is what the
         state reveals, so the checked and indeterminate rules target the SVG, not
         the span -- showing the span alone left the glyph hidden. */
      :host([checked]) .check svg,
      :host([indeterminate]) .dash svg {
        display: block;
      }
      :host([disabled]) {
        pointer-events: none;
      }
    `,
    generatedStyles,
    css`
      @media (forced-colors: active) {
        .box {
          border-color: ButtonText !important;
        }
        :host([checked]) .box,
        :host([indeterminate]) .box {
          forced-color-adjust: none;
          background: Highlight !important;
          border-color: Highlight !important;
          color: HighlightText !important;
        }
      }
    `,
  ];

  @property({ type: Boolean, reflect: true }) checked = false;
  /** IsChecked = null: the box shows a bar and the next click clears it. */
  @property({ type: Boolean, reflect: true }) indeterminate = false;
  @property({ type: Boolean, attribute: "three-state", reflect: true }) threeState = false;
  @property({ type: Boolean, reflect: true }) disabled = false;

  protected override render() {
    return html`
      <span class="box" part="box">
        <span class="check" aria-hidden="true">${unsafeSVG(iconMarkup("CheckMark"))}</span>
        <span class="dash" part="dash" aria-hidden="true">${unsafeSVG(iconMarkup("DashKey"))}</span>
      </span>
      <slot></slot>
    `;
  }

  protected override updated(changed: Map<PropertyKey, unknown>) {
    if (changed.has("checked") || changed.has("indeterminate")) {
      this.setAttribute("aria-checked", this.indeterminate ? "mixed" : String(this.checked));
    }
  }

  protected override firstUpdated() {
    this.setAttribute("role", "checkbox");
    this.addEventListener("click", () => {
      if (this.disabled) return;
      // ToggleButton_Partial.cpp: null -> false, checked -> null when three-state,
      // unchecked -> checked.
      if (this.indeterminate) {
        this.indeterminate = false;
        this.checked = false;
      } else if (this.checked) {
        this.checked = false;
        this.indeterminate = this.threeState;
      } else {
        this.checked = true;
      }
      this.setAttribute("aria-checked", this.indeterminate ? "mixed" : String(this.checked));
      // A checkbox that changes without saying so cannot be bound; WinUI raises
      // Checked/Unchecked here, which the web spells as a bubbling change event.
      this.dispatchEvent(
        new CustomEvent("change", {
          detail: this.indeterminate ? null : this.checked,
          bubbles: true,
          composed: true,
        }),
      );
    });
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-checkbox": WinUICheckBox;
  }
}
