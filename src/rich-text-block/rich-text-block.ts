import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { textAlign, textWrap } from "../internal/text.js";

/**
 * `winui-rich-text-block`: formatted paragraphs.
 *
 * BaseRichTextBlockStyle is SemiBold 14 and BodyRichTextBlockStyle sets Normal, so the body text
 * of a RichTextBlock runs at 14/20 with no weight. Paragraphs carry no margin of their own in
 * XAML (a `Paragraph` has none), so the spacing between blocks is the page's to set. The
 * sample-set Blocks, selection and wrapping properties are exposed here.
 */
@customElement("winui-rich-text-block")
export class WinUIRichTextBlock extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        font-size: var(--winui-text-body, 14px);
        line-height: var(--winui-leading-body, 20px);
        font-weight: 400;
      }
      ::slotted(p) {
        margin: 0;
      }
      ::slotted(strong) {
        font-weight: 600;
      }
      :host::selection {
        background: var(--winui-selection, Highlight);
      }
    `,
  ];

  /** The sample's Blocks become the slot content; the property keeps the name readable. */
  @property() blocks = "";
  @property({ attribute: "is-text-selection-enabled", type: Boolean, reflect: true })
  isTextSelectionEnabled = false;
  @property({ attribute: "selection-highlight-color", reflect: true })
  selectionHighlightColor = "";
  @property({ attribute: "text-alignment", reflect: true }) textAlignment = "";
  @property({ attribute: "text-wrapping", reflect: true }) textWrapping = "";

  protected override render() {
    return html`<slot></slot>`;
  }

  protected override updated() {
    const style = this.style;
    style.textAlign = this.textAlignment ? textAlign(this.textAlignment) : "";
    style.whiteSpace = this.textWrapping ? textWrap(this.textWrapping) : "";
    style.userSelect = this.isTextSelectionEnabled ? "text" : "";
    if (this.selectionHighlightColor) {
      style.setProperty("--winui-selection", this.selectionHighlightColor);
    } else {
      style.removeProperty("--winui-selection");
    }
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-rich-text-block": WinUIRichTextBlock;
  }
}
