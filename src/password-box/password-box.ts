import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property, state } from "lit/decorators.js";
import { resetStyles } from "../internal/base.js";
import { WinUIFormElement } from "../internal/form.js";
import { iconMarkup } from "../internal/icons.js";

/**
 * `winui-password-box`: the WinUI 3 password field.
 *
 * PasswordBox_themeresources.xaml keeps the TextBox surface (`TextControlThemeMinHeight` 32,
 * `TextControlThemePadding` 10,3,6,6, the gradient edge) and adds a reveal ToggleButton:
 * 30px wide, `HelperButtonThemePadding` 0,0,-2,0, which turns the field into plain text while it
 * is checked.
 */
@customElement("winui-password-box")
export class WinUIPasswordBox extends WinUIFormElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
        min-width: 64px;
      }
      .root {
        display: flex;
        align-items: center;
        width: 100%;
        min-height: 32px;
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
        border-bottom: 2px solid var(--winui-accent);
      }
      input {
        flex: 1;
        min-width: 0;
        border: 0;
        padding: 3px 6px 6px 10px;
        background: transparent;
        font: inherit;
        color: inherit;
        outline: none;
      }
      input::placeholder {
        color: var(--winui-text-secondary);
      }
      .reveal {
        display: grid;
        place-items: center;
        width: 30px;
        align-self: stretch;
        padding: 0 0 0 0;
        border: 0;
        background: transparent;
        color: var(--winui-text-secondary);
        font-size: 16px;
        cursor: default;
      }
      .reveal:hover {
        color: var(--winui-text-primary);
      }
      :host([disabled]) .root {
        background: var(--winui-control-fill-disabled);
        color: var(--winui-text-disabled);
      }
    `,
  ];

  @property() placeholder = "";
  @property() value = "";
  @property({ type: Boolean, attribute: "reveal-mode" }) revealMode = true;
  @property({ type: Boolean, reflect: true }) disabled = false;
  @state() private revealed = false;

  protected override formValue() {
    return this.value || null;
  }

  protected override render() {
    return html`
      <div class="root" part="root">
        <input
          type=${this.revealed ? "text" : "password"}
          .value=${this.value}
          placeholder=${this.placeholder}
          ?disabled=${this.disabled}
          @input=${this.onInput}
        />
        ${
          this.revealMode
            ? html`<button
                class="reveal"
                part="reveal"
                aria-label="Show password"
                @click=${() => (this.revealed = !this.revealed)}
              >
                ${unsafeSVG(iconMarkup("RedEye"))}
              </button>`
            : null
        }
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
    "winui-password-box": WinUIPasswordBox;
  }
}
