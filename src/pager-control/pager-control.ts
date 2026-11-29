import { css, html, type PropertyValues } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property, state } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";
import firstPageGlyph from "../../iconset/svg/uE892.svg?raw";
import lastPageGlyph from "../../iconset/svg/uE893.svg?raw";
import moreGlyph from "../../iconset/svg/uE10C.svg?raw";

/** A number panel entry: a page index, or the gap WinUI draws as a More symbol. */
type PanelItem = number | "ellipsis";

/**
 * `winui-pager-control`: first/previous, the page panel, next/last.
 *
 * PagerControl_themeresources.xaml:32-40 gives the four navigation buttons a 40x40 box and
 * the page buttons `MinWidth` 32 with `MinHeight` 20 (:87-88). The page panel is a
 * horizontal StackLayout with 5px spacing (PagerControl.xaml:158-161) and the current page
 * is marked by an accent 2px line with a 1px radius under the panel, not by a filled button
 * (PagerControl.xaml:163, PagerControl_themeresources.xaml:5). The glyphs are the Segoe
 * MDL2 arrows PagerControl.xaml:146-147 and :171-172 use: E892, E76B, E76C and E893; the
 * gap between two page runs is the SymbolIcon More that PagerControl.cpp:734-739 appends.
 *
 * PagerControl.cpp:440-466 disables first/previous on page 0 and next/last on the last page;
 * :524-561 picks the page panel window — all pages below 8, the first five, the last five or
 * the three around the selection, with the first and last page always shown (:600-690).
 */
@customElement("winui-pager-control")
export class WinUIPagerControl extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
        align-items: center;
      }
      button {
        display: grid;
        place-items: center;
        padding: 0;
        border: 0;
        background: transparent;
        color: var(--winui-text-primary);
        font: inherit;
        cursor: default;
      }
      .nav {
        width: 40px;
        height: 40px;
        border-radius: 4px;
      }
      .nav:hover:not(:disabled) {
        background: var(--winui-subtle-fill-secondary);
      }
      .nav:disabled {
        color: var(--winui-text-disabled);
      }
      /* PagerControl.xaml:158-161 - horizontal StackLayout, Spacing 5. */
      .panel {
        position: relative;
        display: inline-flex;
        gap: 5px;
        align-self: stretch;
        align-items: center;
      }
      /* PagerControl.xaml:163 - the indicator hugs the bottom of the panel. */
      .page {
        min-width: 32px;
        min-height: 20px;
      }
      .page:hover {
        background: var(--winui-subtle-fill-secondary);
      }
      /* SymbolIcon More, drawn at the control's font size. */
      .ellipsis {
        display: grid;
        place-items: center;
      }
      .indicator {
        position: absolute;
        bottom: 0;
        height: 2px;
        border-radius: 1px;
        background: var(--winui-accent);
      }
      :host([hidden]) {
        display: none;
      }
    `,
  ];

  @property({ type: Number, attribute: "page-count" }) pageCount = 5;
  @property({ type: Number }) selected = 0;
  @state() private indicator = { left: 0, width: 0 };

  protected override willUpdate(changed: PropertyValues) {
    if (!changed.has("selected") && !changed.has("pageCount")) return;
    /* PagerControl.cpp:313-327 keeps the index inside the page range. */
    const last = Math.max(0, Math.max(0, this.pageCount) - 1);
    const clamped = Math.min(Math.max(0, this.selected), last);
    if (clamped !== this.selected) this.selected = clamped;
  }

  protected override updated() {
    const panel = this.renderRoot.querySelector<HTMLElement>(".panel");
    const current = panel?.querySelector<HTMLElement>('.page[aria-current="true"]');
    const left = current ? current.offsetLeft : 0;
    const width = current ? current.offsetWidth : 0;
    if (left !== this.indicator.left || width !== this.indicator.width) {
      this.indicator = { left, width };
    }
  }

  protected override render() {
    const total = Math.max(0, this.pageCount);
    const atStart = this.selected <= 0;
    const atEnd = total === 0 || this.selected >= total - 1;
    return html`
      <button
        class="nav flip"
        part="first"
        aria-label="First page"
        ?disabled=${atStart}
        @click=${() => this.go(0)}
      >
        <span class="icon">${unsafeSVG(firstPageGlyph)}</span>
      </button>
      <button
        class="nav flip"
        part="previous"
        aria-label="Previous page"
        ?disabled=${atStart}
        @click=${() => this.go(this.selected - 1)}
      >
        <span class="icon">${unsafeSVG(iconMarkup("chevron-left"))}</span>
      </button>
      <div class="panel" part="panel">
        ${this.items(total).map((item) =>
          item === "ellipsis"
            ? html`<span class="ellipsis" aria-hidden="true"
                ><span class="icon">${unsafeSVG(moreGlyph)}</span></span
              >`
            : html`
                <button
                  class="page"
                  part="page"
                  aria-current=${String(item === this.selected)}
                  @click=${() => this.go(item)}
                >
                  ${item + 1}
                </button>
              `,
        )}
        <span
          class="indicator"
          part="indicator"
          style="left: ${this.indicator.left}px; width: ${this.indicator.width}px"
        ></span>
      </div>
      <button
        class="nav flip"
        part="next"
        aria-label="Next page"
        ?disabled=${atEnd}
        @click=${() => this.go(this.selected + 1)}
      >
        <span class="icon">${unsafeSVG(iconMarkup("chevron-right"))}</span>
      </button>
      <button
        class="nav flip"
        part="last"
        aria-label="Last page"
        ?disabled=${atEnd}
        @click=${() => this.go(total - 1)}
      >
        <span class="icon">${unsafeSVG(lastPageGlyph)}</span>
      </button>
    `;
  }

  private items(total: number): PanelItem[] {
    if (total <= 0) return [];
    if (total < 8) return Array.from({ length: total }, (_, index) => index);
    const selected = Math.min(this.selected, total - 1);
    if (selected < 4) return [0, 1, 2, 3, 4, "ellipsis", total - 1];
    if (selected >= total - 4) {
      return [0, "ellipsis", total - 5, total - 4, total - 3, total - 2, total - 1];
    }
    /* PagerControl.cpp:656-690 shows three buttons around the selection; its labels use the
       zero-based index, this list keeps the one-based page number the button displays. */
    return [0, "ellipsis", selected, selected + 1, selected + 2, "ellipsis", total - 1];
  }

  private go(page: number) {
    const total = Math.max(0, this.pageCount);
    if (total === 0) return;
    const next = Math.min(total - 1, Math.max(0, page));
    if (next === this.selected) return;
    this.selected = next;
    this.dispatchEvent(
      new CustomEvent("page-change", { detail: next, bubbles: true, composed: true }),
    );
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-pager-control": WinUIPagerControl;
  }
}
