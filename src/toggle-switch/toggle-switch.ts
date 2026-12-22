import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { resetStyles } from "../internal/base.js";
import { WinUIFormElement } from "../internal/form.js";
import { generatedStyles } from "./toggle-switch.generated.js";

/**
 * `winui-toggle-switch`: the WinUI 3 switch.
 *
 * The template paints two tracks and two knobs and cross-fades between them: OuterBorder and
 * SwitchKnobOff for Off, SwitchKnobBounds and SwitchKnobOn for On. Those are separate named
 * parts, so they are separate elements here and the generated styles own their colours. This
 * file owns the layout, the opacity swap and the knob slide.
 */
@customElement("winui-toggle-switch")
export class WinUIToggleSwitch extends WinUIFormElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
        flex-direction: column;
        align-items: stretch;
        gap: 0;
        /* ToggleSwitchThemeMinWidth 154 (ToggleSwitch_themeresources.xaml:188). The style
           publishes no MinHeight and no outer margin — the 10px above and below the track are
           the template's own rows (ToggleSwitchPreContentMargin/PostContentMargin, :186-187),
           carried by the button's padding below. */
        min-width: 154px;
        cursor: default;
      }
      /* ToggleSwitchTopHeaderMargin is 0,0,0,4. */
      .header {
        margin-bottom: 4px;
      }
      .header:empty,
      .label:empty {
        display: none;
      }
      .state-content {
        display: grid;
        pointer-events: none;
      }
      .state-content > span {
        grid-area: 1 / 1;
        opacity: 0;
      }
      /* The OnContent/OffContent visual states use Duration=0, not a content fade. */
      .state-content > .state-off,
      :host([checked]) .state-content > .state-on {
        opacity: 1;
      }
      :host([checked]) .state-content > .state-off {
        opacity: 0;
      }
      .track {
        position: relative;
        flex: none;
        width: 40px;
        height: 20px;
      }
      .area {
        position: absolute;
        inset: -5px 0;
        pointer-events: none;
      }
      .track-off,
      .track-on {
        position: absolute;
        inset: 0;
        border: 1px solid transparent;
        border-radius: 10px;
        transition:
          opacity var(--winui-duration-faster) var(--winui-ease-standard),
          background var(--winui-duration-faster) var(--winui-ease-standard),
          border-color var(--winui-duration-faster) var(--winui-ease-standard);
      }
      .track-on {
        opacity: 0;
      }
      :host([checked]) .track-on {
        opacity: 1;
      }
      :host([checked]) .track-off {
        opacity: 0;
      }
      .knobs {
        position: absolute;
        top: 0;
        left: 0;
        display: grid;
        width: 20px;
        height: 20px;
        transition: transform var(--winui-duration-normal) var(--winui-ease-standard);
      }
      .knob {
        position: relative;
        grid-area: 1 / 1;
        align-self: center;
        justify-self: center;
        width: 12px;
        height: 12px;
        border-radius: 50%;
        transition:
          width var(--winui-duration-faster) var(--winui-ease-standard),
          height var(--winui-duration-faster) var(--winui-ease-standard),
          opacity var(--winui-duration-faster) var(--winui-ease-standard);
      }
      .knob-on {
        opacity: 0;
        margin-inline-end: 1px;
      }
      .knob-off {
        margin-inline-start: -1px;
      }
      .knob-on::after {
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
      :host([checked]) .knobs {
        transform: translateX(20px);
      }
      :host([checked]) .knob-off {
        opacity: 0;
      }
      :host([checked]) .knob-on {
        opacity: 1;
      }
      /* PointerOver grows the knob to 14 on the 83ms faster curve (:268-278). */
      :host(:hover) .knob {
        width: 14px;
        height: 14px;
      }
      /* Pressed pins the visible knob toward its outer edge: SwitchKnobOn aligns right with a
         3px margin, SwitchKnobOff aligns left (:283-287). Setters, not a storyboard — instant. */
      :host(:active) .knob-on {
        justify-self: end;
        margin-inline-end: 3px;
      }
      :host(:active) .knob-off {
        justify-self: start;
        margin-inline-start: 3px;
      }
      :host([disabled]) button {
        pointer-events: none;
      }
      button {
        display: inline-flex;
        flex: 1;
        align-items: center;
        gap: 12px;
        width: 100%;
        /* ToggleSwitchPreContentMargin/PostContentMargin 10 (:186-187) — the template's rows
           above and below the track. */
        padding: 10px 0;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        text-align: start;
        cursor: default;
      }
    `,
    generatedStyles,
    css`
      @media (forced-colors: active) {
        .track-off,
        .track-on {
          border-color: ButtonText !important;
        }
        :host([checked]) .track-on {
          forced-color-adjust: none;
          background: Highlight !important;
          border-color: Highlight !important;
        }
        :host([checked]) .knob-on {
          forced-color-adjust: none;
          background: HighlightText !important;
        }
      }
    `,
  ];

  @property() header = "";
  @property({ attribute: "on-content" }) onContent = "On";
  @property({ attribute: "off-content" }) offContent = "Off";
  @property({ type: Boolean, reflect: true }) checked = false;
  @property({ type: Boolean, reflect: true }) disabled = false;

  protected override render() {
    return html`
      <div class="header" part="header">${this.header}</div>
      <button
        type="button"
        role="switch"
        aria-checked=${this.checked}
        ?disabled=${this.disabled}
        @click=${this.toggle}
      >
        <span class="label"><slot></slot></span>
        <span class="track">
          <span class="area"></span>
          <span class="track-off"></span>
          <span class="track-on"></span>
          <span class="knobs">
            <span class="knob knob-off"></span>
            <span class="knob knob-on"></span>
          </span>
        </span>
        <span class="state-content" part="state-content">
          <span class="state-off" aria-hidden=${this.checked}>${this.offContent}</span>
          <span class="state-on" aria-hidden=${!this.checked}>${this.onContent}</span>
        </span>
      </button>
    `;
  }

  private toggle() {
    this.checked = !this.checked;
    this.dispatchEvent(
      new CustomEvent("toggled", { detail: this.checked, bubbles: true, composed: true }),
    );
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-toggle-switch": WinUIToggleSwitch;
  }
}
