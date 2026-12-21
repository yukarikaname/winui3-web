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
        flex-direction: column;
        min-width: 64px;
        /* The same TextControl border as the text box: PasswordBox's template sets
           TextControlBorderBrush (generic.xaml:20271) -- SystemBaseMediumLowColor at 40%,
           60% on the PointerOver state and the accent when focused, on one uniform
           BorderElement with no bottom line. Inlined because the token generator's palette
           is not in this checkout. */
        --text-control-border: rgba(0, 0, 0, 0.4);
        --text-control-border-hover: rgba(0, 0, 0, 0.6);
        --text-control-bg: rgba(255, 255, 255, 0.4);
        --text-control-bg-hover: rgba(255, 255, 255, 0.6);
      }
      :host([data-theme="dark"]) {
        --text-control-border: rgba(255, 255, 255, 0.4);
        --text-control-border-hover: rgba(255, 255, 255, 0.6);
        --text-control-bg: rgba(0, 0, 0, 0.4);
        --text-control-bg-hover: rgba(0, 0, 0, 0.6);
      }
      .header {
        margin-bottom: 8px;
        font-weight: 400;
      }
      .header:empty {
        display: none;
      }
      :host([disabled]) .header {
        color: var(--winui-text-disabled);
      }
      .root {
        display: flex;
        align-items: center;
        width: 100%;
        min-height: 32px;
        border: 1px solid var(--text-control-border);
        border-radius: 4px;
        background: var(--text-control-bg);
        color: var(--winui-text-primary);
      }
      .root:hover {
        background: var(--text-control-bg-hover);
        border-color: var(--text-control-border-hover);
      }
      :host(:focus-within) .root {
        border-color: var(--winui-accent);
      }
      .input-wrap {
        position: relative;
        display: flex;
        flex: 1;
        min-width: 0;
      }
      input {
        flex: 1;
        width: 100%;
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
      input.masked {
        color: transparent;
        caret-color: var(--winui-text-primary);
      }
      input.masked::selection {
        color: transparent;
      }
      .mask {
        position: absolute;
        inset: 0;
        padding: 3px 6px 6px 10px;
        overflow: hidden;
        color: var(--winui-text-primary);
        font: inherit;
        white-space: pre;
        pointer-events: none;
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

  /* PasswordBox_themeresources.xaml: PasswordBoxTopHeaderMargin is 0,0,0,8. */
  @property() header = "";
  @property() placeholder = "";
  @property() value = "";
  /** CPasswordBox::Initialize uses U+25CF BlackCircle. */
  @property({ attribute: "password-char" }) passwordChar = "●";
  /** PasswordRevealMode: Peek, Hidden or Visible. */
  @property({ attribute: "password-reveal-mode" }) passwordRevealMode = "peek";
  /** @deprecated Use password-reveal-mode="hidden" to remove the button. */
  @property({ type: Boolean, attribute: "reveal-mode" }) revealMode = true;
  @property({ type: Boolean, reflect: true }) disabled = false;
  @state() private revealed = false;

  protected override formValue() {
    return this.value || null;
  }

  protected override render() {
    const mode = this.passwordRevealMode.toLowerCase();
    const visible = mode === "visible" || (mode === "peek" && this.revealed);
    const customMask = !visible && this.passwordChar !== "●";
    const mask = Array.from(this.value, () => Array.from(this.passwordChar)[0] ?? "●").join("");
    return html`
      <div class="header" part="header">${this.header}</div>
      <div class="root" part="root">
        <div class="input-wrap">
          <input
            class=${customMask ? "masked" : ""}
            type=${customMask || visible ? "text" : "password"}
            .value=${this.value}
            placeholder=${this.placeholder}
            ?disabled=${this.disabled}
            @input=${this.onInput}
          />
          ${customMask ? html`<span class="mask" aria-hidden="true">${mask}</span>` : null}
        </div>
        ${
          mode === "peek" && this.revealMode
            ? html`<button
                class="reveal"
                part="reveal"
                aria-label="Show password"
                aria-pressed=${this.revealed}
                ?disabled=${this.disabled}
                @pointerdown=${this.onRevealStart}
                @pointerup=${this.onRevealEnd}
                @pointercancel=${this.onRevealEnd}
                @keydown=${this.onRevealKey}
                @keyup=${this.onRevealEnd}
              >
                ${unsafeSVG(iconMarkup("RedEye"))}
              </button>`
            : null
        }
      </div>
    `;
  }

  private onRevealStart(event: PointerEvent) {
    if (this.disabled || event.button !== 0) return;
    event.preventDefault();
    (event.currentTarget as HTMLButtonElement).setPointerCapture(event.pointerId);
    this.revealed = true;
  }

  private onRevealEnd(event: Event) {
    if (event.type === "keyup" && ![" ", "Enter"].includes((event as KeyboardEvent).key)) return;
    this.revealed = false;
  }

  private onRevealKey(event: KeyboardEvent) {
    if (![" ", "Enter"].includes(event.key)) return;
    event.preventDefault();
    this.revealed = true;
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
