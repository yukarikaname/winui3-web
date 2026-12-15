import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";

/**
 * `winui-pips-pager`: the row of dots that pages a small set of views.
 *
 * PipsPager_themeresources.xaml:94-95 sizes a horizontal pip at 12x24, and :100-101 draw
 * the normal and the selected pip with the same `CircleFill` glyph: selection is the dot
 * growing from `PipsPagerNormalGlyphFontSize` 4 (:108) to `PipsPagerSelectedGlyphFontSize`
 * 6 (:107), not a wider pill. The 12px pitch is the button box itself, because the pips
 * sit in a StackLayout without spacing (PipsPager.xaml:83-87). Pointer over grows the dot
 * to the selected size and dims it to TextFillColorSecondary (:45, :227-231).
 *
 * Defaults come from PipsPager.idl: NumberOfPages -1 (:47), SelectedPageIndex 0 (:50),
 * MaxVisiblePips 5 (:53) and both navigation buttons Collapsed (:55-58); a button is 24x24
 * with an 8px arrow (:104-106) and rests at opacity 0 on its edge unless WrapMode is Wrap
 * (PipsPager.cpp:200-201). The circle is drawn as a 0.9375em disc, matching the glyph's
 * 1920/2048 em footprint in iconset/svg/uEA3B.svg.
 */
@customElement("winui-pips-pager")
export class WinUIPipsPager extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
        align-items: center;
        gap: 0;
      }
      .pips {
        display: inline-flex;
        align-items: center;
      }
      button {
        display: grid;
        place-items: center;
        padding: 0;
        border: 0;
        /* PipsPagerSelectionIndicatorBackground = ControlFillColorTransparentBrush */
        background: transparent;
        color: var(--winui-control-strong-fill);
        cursor: default;
      }
      .pip {
        width: 12px;
        height: 24px;
        font-size: 4px;
      }
      .pip::before {
        content: "";
        width: 0.9375em;
        height: 0.9375em;
        border-radius: 50%;
        background: currentColor;
      }
      .pip:hover,
      .pip[aria-current="true"] {
        font-size: 6px;
      }
      .pip:hover {
        color: var(--winui-text-secondary);
      }
      .nav {
        width: 24px;
        height: 24px;
        border-radius: 4px;
        font-size: 8px;
      }
      .nav:hover {
        color: var(--winui-text-secondary);
      }
      .nav:active .icon {
        transform: scale(0.875);
      }
      /* Hidden at the ends, and for VisibleOnPointerOver outside of hover. */
      .nav[data-hidden] {
        opacity: 0;
      }
      .nav.pointer-over {
        opacity: 0;
      }
      :host(:hover) .nav.pointer-over {
        opacity: 1;
      }
      :host([hidden]) {
        display: none;
      }
    `,
  ];

  @property({ type: Number, attribute: "number-of-pages" })
  get numberOfPages() {
    return this.pages;
  }
  set numberOfPages(value: number) {
    this.pages = value;
  }
  @property({ type: Number }) pages = -1;

  @property({ type: Number, attribute: "selected-page-index" })
  get selectedPageIndex() {
    return this.selected;
  }
  set selectedPageIndex(value: number) {
    this.selected = value;
  }
  @property({ type: Number }) selected = 0;
  @property({ type: Number, attribute: "max-visible-pips" }) maxVisiblePips = 5;
  @property({ attribute: "previous-button-visibility" }) previousButtonVisibility = "collapsed";
  @property({ attribute: "next-button-visibility" }) nextButtonVisibility = "collapsed";

  protected override render() {
    const { start, count } = this.window();
    return html`
      ${this.navigation("previous", this.selected > 0)}
      <div class="pips" part="pips">
        ${Array.from(
          { length: count },
          (_, offset) => html`
            <button
              type="button"
              class="pip"
              part="pip"
              aria-current=${String(start + offset === this.selected)}
              aria-label=${String(start + offset + 1)}
              aria-posinset=${String(start + offset + 1)}
              aria-setsize=${String(this.pages)}
              @click=${() => this.select(start + offset)}
            ></button>
          `,
        )}
      </div>
      ${this.navigation("next", this.pages < 0 || this.selected < this.pages - 1)}
    `;
  }

  /* PipsPager.cpp:200-236: collapsed by default, hidden at an edge, disabled when there is
     nothing to page through. */
  private navigation(kind: "previous" | "next", hasMore: boolean) {
    const visibility =
      kind === "previous" ? this.previousButtonVisibility : this.nextButtonVisibility;
    if (visibility === "collapsed") return "";
    const hidden = !hasMore || this.pages === 0 || this.maxVisiblePips === 0;
    return html`
      <button
        type="button"
        class="nav ${visibility === "pointerover" ? "pointer-over" : ""}"
        part=${kind}
        aria-label=${kind === "previous" ? "Previous page" : "Next page"}
        ?disabled=${hidden}
        ?data-hidden=${hidden}
        @click=${() => this.select(this.selected + (kind === "previous" ? -1 : 1))}
      >
        <span class="icon">
          ${unsafeSVG(iconMarkup(kind === "previous" ? "ChevronLeft" : "ChevronRight"))}
        </span>
      </button>
    `;
  }

  /* PipsPager.cpp:288-309: the pips are sized for at most MaxVisiblePips indicators and
     scroll so the selected page stays centred. */
  private window() {
    const visible = Math.max(0, this.maxVisiblePips);
    const total = this.pages;
    if (visible === 0 || total === 0) return { start: 0, count: 0 };
    const count = total < 0 ? visible : Math.min(visible, total);
    const centred = Math.max(0, this.selected - Math.floor((visible - 1) / 2));
    const start = total < 0 ? centred : Math.min(centred, Math.max(0, total - count));
    return { start, count };
  }

  private select(index: number) {
    const upper = this.pages < 0 ? Number.MAX_SAFE_INTEGER : this.pages - 1;
    const next = Math.min(Math.max(0, index), Math.max(0, upper));
    if (next === this.selected) return;
    this.selected = next;
    this.dispatchEvent(
      new CustomEvent("selection-change", { detail: next, bubbles: true, composed: true }),
    );
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-pips-pager": WinUIPipsPager;
  }
}
