import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { resetStyles } from "../internal/base.js";
import { WinUIFormElement } from "../internal/form.js";
import { generatedStyles } from "./radio-button.generated.js";
import { fontWeight as cssFontWeight } from "../internal/text.js";

/**
 * `winui-radio-button`: the WinUI 3 radio button.
 *
 * The template stacks four 20px elements: OuterEllipse (the off ring), CheckOuterEllipse (the
 * accent ring, opacity 0 until checked), PressedCheckGlyph (the pressed dot) and CheckGlyph
 * (the accent dot). Each one is a named template part, so the generated styles paint them and
 * this file only owns the opacity changes and the layout.
 */
@customElement("winui-radio-button")
export class WinUIRadioButton extends WinUIFormElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
      }
      button {
        display: grid;
        grid-template-columns: 20px auto;
        align-items: start;
        min-width: 120px;
        min-height: 32px;
        padding: 0;
        border: 0;
        background: transparent;
        color: var(--winui-text-primary);
        font: inherit;
        text-align: start;
        cursor: default;
      }
      .box {
        position: relative;
        width: 20px;
        height: 20px;
        margin-top: 6px;
        flex: none;
      }
      .ring,
      .ring-checked,
      .glyph,
      .pressed-glyph {
        position: absolute;
        border: 1px solid transparent;
        border-radius: 50%;
      }
      .ring,
      .ring-checked {
        inset: 0;
      }
      .ring-checked,
      .glyph,
      .pressed-glyph {
        opacity: 0;
      }
      /* CheckGlyph is RadioButtonCheckGlyphSize 12 (RadioButton_themeresources.xaml:179),
         centred in the 20px icon column; PressedCheckGlyph is a 4px dot, also centred (:376).
         The state machine resizes both on the framework's curves: PointerOver grows the dot to
         14 (:255-260, ControlNormalAnimationDuration 250ms), Pressed shrinks CheckGlyph to 10
         (:291-296) and grows PressedCheckGlyph from 4 to 10 (:298-306,
         ControlFastAnimationDuration 167ms), Disabled grows CheckGlyph to 14 on the faster
         curve (:338-345). The CheckStates group runs after CommonStates, so its Checked setter
         pins PressedCheckGlyph back to 0 (:353): a pressed CHECKED radio shrinks its own dot,
         while the pressed dot only shows on a pressed UNCHECKED one. */
      .glyph {
        top: 4px;
        left: 4px;
        width: 12px;
        height: 12px;
        border: 0;
        transition:
          width var(--winui-duration-normal) var(--winui-ease-standard),
          height var(--winui-duration-normal) var(--winui-ease-standard),
          top var(--winui-duration-normal) var(--winui-ease-standard),
          left var(--winui-duration-normal) var(--winui-ease-standard);
      }
      .pressed-glyph {
        top: 8px;
        left: 8px;
        width: 4px;
        height: 4px;
        border: 0;
        transition:
          width var(--winui-duration-fast) var(--winui-ease-standard),
          height var(--winui-duration-fast) var(--winui-ease-standard),
          top var(--winui-duration-fast) var(--winui-ease-standard),
          left var(--winui-duration-fast) var(--winui-ease-standard);
      }
      :host([checked]) .ring {
        opacity: 0;
      }
      :host([checked]) .ring-checked,
      :host([checked]) .glyph {
        opacity: 1;
      }
      :host([checked]:hover) .glyph {
        top: 3px;
        left: 3px;
        width: 14px;
        height: 14px;
      }
      :host([checked]:active) .glyph {
        top: 5px;
        left: 5px;
        width: 10px;
        height: 10px;
      }
      :host(:not([checked]):active) .pressed-glyph {
        opacity: 1;
        top: 5px;
        left: 5px;
        width: 10px;
        height: 10px;
      }
      :host([disabled][checked]) .glyph {
        top: 3px;
        left: 3px;
        width: 14px;
        height: 14px;
        transition-duration: var(--winui-duration-fast);
      }
      .glyph::after,
      .pressed-glyph::after {
        content: "";
        position: absolute;
        inset: 0;
        border-radius: inherit;
        padding: 1px;
        pointer-events: none;
        -webkit-mask:
          linear-gradient(#000 0 0) content-box,
          linear-gradient(#000 0 0);
        -webkit-mask-composite: xor;
        mask-composite: exclude;
      }
      .label {
        padding: 6px 0 0 8px;
      }
      :host([disabled]) button {
        pointer-events: none;
      }
    `,
    generatedStyles,
    css`
      @media (forced-colors: active) {
        .ring,
        .ring-checked {
          border-color: ButtonText !important;
        }
        :host([checked]) .ring-checked {
          forced-color-adjust: none;
          background: Highlight !important;
          border-color: Highlight !important;
        }
        :host([checked]) .glyph {
          forced-color-adjust: none;
          background: HighlightText !important;
        }
      }
    `,
  ];

  @property({ type: Boolean, reflect: true }) checked = false;
  @property({ type: Boolean, reflect: true }) disabled = false;
  @property({ attribute: "group-name" }) groupName = "";
  /** @deprecated Use group-name. */
  @property() group = "";
  @property({ attribute: "font-weight" }) fontWeight = "";

  protected override render() {
    return html`
      <button
        type="button"
        role="radio"
        aria-checked=${this.checked}
        ?disabled=${this.disabled}
        @click=${this.select}
      >
        <span class="box">
          <span class="ring"></span>
          <span class="ring-checked"></span>
          <span class="pressed-glyph"></span>
          <span class="glyph"></span>
        </span>
        <span class="label"><slot></slot></span>
      </button>
    `;
  }

  protected override updated(changed: Map<PropertyKey, unknown>) {
    super.updated(changed);
    this.style.fontWeight = this.fontWeight
      ? /^\d+$/.test(this.fontWeight)
        ? this.fontWeight
        : cssFontWeight(this.fontWeight)
      : "";
    // RadioButton::OnChecked updates the group for programmatic changes too.
    if (changed.has("checked") && this.checked) this.updateGroup();
  }

  private updateGroup() {
    const name = this.groupName || this.group;
    // GetParentForGroup uses the visual root for a named group and the parent otherwise.
    const scope = (name ? this.getRootNode() : this.parentElement) as
      Document | ShadowRoot | HTMLElement | null;
    for (const other of scope?.querySelectorAll("winui-radio-button") ?? []) {
      if (other !== this && ((other as WinUIRadioButton).groupName || other.group) === name) {
        (other as WinUIRadioButton).checked = false;
      }
    }
  }

  private select() {
    this.checked = true;
    this.dispatchEvent(new CustomEvent("checked", { bubbles: true, composed: true }));
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-radio-button": WinUIRadioButton;
  }
}
