import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { resetStyles } from "../internal/base.js";
import { WinUIFormElement } from "../internal/form.js";
import { iconMarkup } from "../internal/icons.js";
import { characterSpacing, fontSize, fontStyle } from "../internal/text.js";

/** `winui-text-box`: a WinUI 3 single- or multi-line text field. */
@customElement("winui-text-box")
export class WinUITextBox extends WinUIFormElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
        flex-direction: column;
        min-width: 64px;
        min-height: 32px;
        /* TextControlBorderBrush is SystemControlForegroundBaseMediumLow (generic.xaml:878,
           4804) -- SystemBaseMediumLowColor, 40% black in Light (:4168) and 40% white in the
           dark-based Default dictionary (:211) -- and the hover state,
           TextControlBorderBrushPointerOver (:879, 4805), is SystemControl-
           HighlightBaseMedium at 60% (:4166, :209). The gallery's BorderElement is one
           uniform border (:21598-21608) whose Focused state recolours the whole brush to the
           accent (:21492+, TextControlBorderBrushFocused :880, 4806); the port's faint sides,
           dark bottom edge and 2px accent bottom line match no part of that template. The
           background walks the same chain: TextControlBackground is
           SystemControlBackgroundAltMediumLow (:874) -- SystemAltMediumLowColor, 40% white in
           Light (:4131) and 40% black in Default (:206) -- and the hover,
           TextControlBackgroundPointerOver (:875), is SystemAltMediumColor at 60% (:4129,
           :204). The focused background -- ChromeWhite behind ChromeBlackHigh text (:876,
           :872) -- waits for a look against a running gallery; the focus keeps the base fill
           and the accent edge until then. The percentages are inlined because the token
           generator's palette is not in this checkout. */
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
        margin-bottom: 4px;
      }
      .header:empty {
        display: none;
      }
      .root {
        display: flex;
        align-items: center;
        gap: 8px;
        width: 100%;
        min-height: 32px;
        /* TextControlThemePadding 10,3,6,6. */
        padding: 3px 6px 6px 10px;
        border: 1px solid var(--text-control-border);
        border-radius: 4px;
        background: var(--text-control-bg);
        color: var(--winui-text-primary);
        box-sizing: border-box;
      }
      .root:hover {
        background: var(--text-control-bg-hover);
        border-color: var(--text-control-border-hover);
      }
      :host(:focus-within) .root {
        border-color: var(--winui-accent);
      }
      .leading {
        display: inline-flex;
        font-size: 14px;
        color: var(--winui-text-secondary);
      }
      input,
      textarea {
        flex: 1;
        min-width: 0;
        border: 0;
        padding: 0;
        background: transparent;
        font: inherit;
        letter-spacing: inherit;
        color: inherit;
        outline: none;
        resize: none;
      }
      textarea {
        white-space: pre-wrap;
      }
      :host([text-wrapping="nowrap" i]) textarea {
        white-space: pre;
      }
      input::placeholder,
      textarea::placeholder {
        color: var(--winui-text-secondary);
      }
      input::selection,
      textarea::selection {
        background: var(--winui-selection, var(--winui-accent));
      }
      :host([disabled]) .root {
        background: var(--winui-control-fill-disabled);
        color: var(--winui-text-disabled);
      }
      /* TemplatesPage.xaml's CustomTextBoxTemplate. Arbitrary XAML ControlTemplates are not
         a supported input format; this named template is ported from the published sample. */
      :host([template="CustomTextBoxTemplate"]) {
        gap: 8px;
        min-width: 200px;
      }
      :host([template="CustomTextBoxTemplate"]) .header {
        margin-bottom: 0;
      }
      :host([template="CustomTextBoxTemplate"]) .root {
        gap: 4px;
        min-width: 200px;
        padding: 4px;
        border-width: 2px;
        border-style: solid;
        border-color: inherit;
        background: var(--winui-card-fill);
      }
      :host([template="CustomTextBoxTemplate"]) input,
      :host([template="CustomTextBoxTemplate"]) textarea {
        padding: 8px;
      }
      @media (forced-colors: active) {
        .root {
          border-color: ButtonText;
        }
        :host(:focus-within) .root {
          border-bottom-color: Highlight;
        }
        input::placeholder,
        textarea::placeholder {
          color: GrayText;
        }
      }
    `,
  ];

  @property() header = "";
  @property() placeholder = "";
  @property() value = "";
  @property({ attribute: "leading-icon" }) leadingIcon = "";
  @property({ type: Boolean, attribute: "accepts-return" }) acceptsReturn = false;
  @property({ attribute: "character-spacing" }) characterSpacing = "";
  @property({ attribute: "font-family" }) fontFamily = "";
  @property({ attribute: "font-size" }) fontSize = "";
  @property({ attribute: "font-style" }) fontStyle = "";
  @property({ type: Boolean, attribute: "is-read-only" }) isReadOnly = false;
  @property({ type: Boolean, attribute: "is-spell-check-enabled" }) isSpellCheckEnabled = false;
  @property({ attribute: "selection-highlight-color" }) selectionHighlightColor = "";
  @property({ attribute: "text-wrapping", reflect: true }) textWrapping = "NoWrap";
  /** The Gallery's named CustomTextBoxTemplate, not a general XAML template parser. */
  @property({ reflect: true }) template = "";
  @property({ type: Boolean, reflect: true }) disabled = false;

  protected override formValue() {
    return this.value || null;
  }

  private input() {
    const value = html`<input
      type="text"
      .value=${this.value}
      placeholder=${this.placeholder}
      ?disabled=${this.disabled}
      ?readonly=${this.isReadOnly}
      spellcheck=${this.isSpellCheckEnabled}
      @input=${this.onInput}
    />`;
    return this.acceptsReturn
      ? html`<textarea
          rows="1"
          .value=${this.value}
          placeholder=${this.placeholder}
          ?disabled=${this.disabled}
          ?readonly=${this.isReadOnly}
          spellcheck=${this.isSpellCheckEnabled}
          @input=${this.onInput}
        ></textarea>`
      : value;
  }

  protected override render() {
    const custom = this.template === "CustomTextBoxTemplate";
    const leading = custom ? "Edit" : this.leadingIcon;
    return html`
      <div class="header" part="header">${this.header}</div>
      <div class="root" part="root">
        ${
          leading
            ? html`<span class="leading icon" aria-hidden="true">
                ${unsafeSVG(iconMarkup(leading))}
              </span>`
            : null
        }
        ${this.input()}
      </div>
    `;
  }

  protected override updated(changed: Map<PropertyKey, unknown>) {
    super.updated(changed);
    this.style.letterSpacing = this.characterSpacing ? characterSpacing(this.characterSpacing) : "";
    this.style.fontFamily = this.fontFamily;
    this.style.fontSize = this.fontSize ? fontSize(this.fontSize) : "";
    this.style.fontStyle = this.fontStyle ? fontStyle(this.fontStyle) : "";
    if (this.selectionHighlightColor) {
      this.style.setProperty("--winui-selection", this.selectionHighlightColor);
    } else {
      this.style.removeProperty("--winui-selection");
    }
    if (this.acceptsReturn) this.grow();
  }

  private grow() {
    const field = this.renderRoot.querySelector("textarea");
    if (!field) return;
    field.style.height = "auto";
    field.style.height = field.scrollHeight + "px";
  }

  private onInput(event: Event) {
    this.value = (event.target as HTMLInputElement | HTMLTextAreaElement).value;
    if (this.acceptsReturn) this.grow();
    this.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-text-box": WinUITextBox;
  }
}
