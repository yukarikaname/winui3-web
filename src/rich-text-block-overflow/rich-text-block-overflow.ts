import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";

/**
 * `winui-rich-text-block-overflow`: one container of a linked-text overflow chain.
 *
 * RichTextBlockOverflow.cpp keeps no content of its own: the master RichTextBlock's BlockLayoutEngine
 * lays the blocks out across the chain, and each container renders the slice that fits its height.
 * OverflowContentTarget points at the next container; the last one trims whatever is left. The
 * element therefore only owns the slice it is given and the link to the container after it.
 */
@customElement("winui-rich-text-block-overflow")
export class WinUIRichTextBlockOverflow extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        overflow: hidden;
        font-size: var(--winui-text-body, 14px);
        line-height: var(--winui-leading-body, 20px);
        font-weight: 400;
      }
      .overflow-content {
        display: block;
      }
      .overflow-content p {
        margin: 0;
      }
      .overflow-content strong {
        font-weight: 600;
      }
      :host::selection {
        background: var(--winui-selection, Highlight);
      }
    `,
  ];

  /** The next container in the chain; null on the last container. */
  @property({ attribute: false }) overflowContentTarget: HTMLElement | null = null;

  protected override render() {
    return html`<div class="overflow-content" part="content"></div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-rich-text-block-overflow": WinUIRichTextBlockOverflow;
  }
}
