import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";

/**
 * `winui-pager-control`: first/previous, page numbers, next/last.
 *
 * PagerControl_themeresources.xaml sizes the number buttons at
 * `PagerControlNumberPanelButtonWidth` 32; the chevrons are the same box, the current page takes
 * the accent, and the ends disable at the bounds.
 */
@customElement("winui-pager-control")
export class WinUIPagerControl extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
      button {
        display: grid;
        place-items: center;
        width: 32px;
        height: 32px;
        padding: 0;
        border: 1px solid transparent;
        border-radius: 4px;
        background: transparent;
        color: var(--winui-text-primary);
        font: inherit;
        cursor: default;
      }
      button:hover:not(:disabled) {
        background: var(--winui-subtle-fill-secondary);
      }
      button[aria-current="true"] {
        background: var(--winui-accent);
        color: var(--winui-accent-button-foreground);
      }
      button:disabled {
        color: var(--winui-text-disabled);
      }
      .icon {
        font-size: 12px;
      }
    `,
  ];

  @property({ type: Number, attribute: "page-count" }) pageCount = 5;
  @property({ type: Number }) selected = 0;

  protected override render() {
    const pages = Array.from({ length: this.pageCount }, (_, index) => index);
    return html`
      <button
        class="flip"
        part="first"
        aria-label="First page"
        ?disabled=${this.selected === 0}
        @click=${() => this.go(0)}
      >
        <span class="icon" aria-hidden="true">${unsafeSVG(iconMarkup("chevron-left"))}</span>
      </button>
      ${pages.map(
        (page) => html`
          <button aria-current=${String(page === this.selected)} @click=${() => this.go(page)}>
            ${page + 1}
          </button>
        `,
      )}
      <button
        class="flip"
        part="last"
        aria-label="Last page"
        ?disabled=${this.selected === this.pageCount - 1}
        @click=${() => this.go(this.pageCount - 1)}
      >
        <span class="icon" aria-hidden="true">${unsafeSVG(iconMarkup("chevron-right"))}</span>
      </button>
    `;
  }

  private go(page: number) {
    this.selected = page;
    this.dispatchEvent(
      new CustomEvent("page-change", { detail: page, bubbles: true, composed: true }),
    );
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-pager-control": WinUIPagerControl;
  }
}
