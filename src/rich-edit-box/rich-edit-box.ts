import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";

/**
 * `winui-rich-edit-box`: the formatted text field.
 *
 * RichEditBox keeps the TextControl surface -- `TextControlThemeMinHeight` 32,
 * `TextControlThemePadding` 10,3,6,6 and the gradient edge -- and edits rich text instead of a
 * value. The editing commands belong to the page's toolbar, so this element exposes the field and
 * reports `change` with its HTML.
 */
@customElement("winui-rich-edit-box")
export class WinUIRichEditBox extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
      }
      .root {
        min-height: 32px;
        padding: 3px 6px 6px 10px;
        border: 1px solid var(--winui-control-stroke-default);
        border-bottom-color: var(--winui-control-strong-stroke-default);
        border-radius: 4px;
        background: var(--winui-control-fill-default);
        color: var(--winui-text-primary);
        font: inherit;
        box-sizing: border-box;
        overflow: auto;
      }
      .root:hover {
        background: var(--winui-control-fill-secondary);
      }
      :host(:focus-within) .root {
        border-bottom: 2px solid var(--winui-accent);
      }
      .root:empty::before {
        content: attr(data-placeholder);
        color: var(--winui-text-secondary);
      }
    `,
  ];

  @property() placeholder = "";
  @property() value = "";

  protected override render() {
    return html`
      <div
        class="root"
        part="root"
        contenteditable="true"
        data-placeholder=${this.placeholder}
        @input=${this.onInput}
      ></div>
    `;
  }

  protected override firstUpdated() {
    const root = this.renderRoot.querySelector<HTMLElement>(".root");
    if (root) root.innerHTML = this.value;
  }

  private onInput(event: Event) {
    this.value = (event.target as HTMLElement).innerHTML;
    this.dispatchEvent(
      new CustomEvent("change", { detail: this.value, bubbles: true, composed: true }),
    );
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-rich-edit-box": WinUIRichEditBox;
  }
}
