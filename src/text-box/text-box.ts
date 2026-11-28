import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { resetStyles } from "../internal/base.js";
import { WinUIFormElement } from "../internal/form.js";
import { iconMarkup } from "../internal/icons.js";

/**
 * `winui-text-box`: a WinUI 3 text field.
 *
 * The shape is TextBox's: `ControlFillColorDefault` behind, a `ControlStrokeColorDefault`
 * outline with the heavier `ControlStrongStrokeColorDefault` along the bottom, 4px corners and
 * 32px height. Focus thickens the bottom edge to 2px in the accent, which is what WinUI draws
 * instead of a focus rectangle.
 */
@customElement("winui-text-box")
export class WinUITextBox extends WinUIFormElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        min-width: 64px;
        min-height: 32px;
      }
      .root {
        display: flex;
        align-items: center;
        gap: 8px;
        width: 100%;
        min-height: 32px;
        /* TextControlThemePadding 10,3,6,6. */
        padding: 3px 6px 6px 10px;
        border: 1px solid var(--winui-control-stroke-default);
        border-bottom-color: var(--winui-control-strong-stroke-default);
        border-radius: 4px;
        background: var(--winui-control-fill-default);
        color: var(--winui-text-primary);
      }
      .root:hover {
        background: var(--winui-control-fill-secondary);
      }
      :host(:focus-within) .root {
        background: var(--winui-control-fill-default);
        border-bottom: 2px solid var(--winui-accent);
        padding-bottom: 0;
      }
      .leading {
        display: inline-flex;
        font-size: 14px;
        color: var(--winui-text-secondary);
      }
      input {
        flex: 1;
        min-width: 0;
        border: 0;
        padding: 0;
        background: transparent;
        font: inherit;
        color: inherit;
        outline: none;
      }
      input::placeholder {
        color: var(--winui-text-secondary);
      }
      :host([disabled]) .root {
        background: var(--winui-control-fill-disabled);
        color: var(--winui-text-disabled);
      }
      @media (forced-colors: active) {
        .root {
          border-color: ButtonText;
        }
        :host(:focus-within) .root {
          border-bottom-color: Highlight;
        }
        input::placeholder {
          color: GrayText;
        }
      }
    `,
  ];

  @property() placeholder = "";
  @property() value = "";
  @property({ attribute: "leading-icon" }) leadingIcon = "";
  @property({ type: Boolean, reflect: true }) disabled = false;

  protected override formValue() {
    return this.value || null;
  }

  protected override render() {
    return html`
      <div class="root" part="root">
        ${
          this.leadingIcon
            ? html`<span class="leading icon" aria-hidden="true">
                ${unsafeSVG(iconMarkup(this.leadingIcon))}
              </span>`
            : null
        }
        <input
          type="text"
          .value=${this.value}
          placeholder=${this.placeholder}
          ?disabled=${this.disabled}
          @input=${this.onInput}
        />
      </div>
    `;
  }

  private onInput(event: Event) {
    this.value = (event.target as HTMLInputElement).value;
    this.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-text-box": WinUITextBox;
  }
}
