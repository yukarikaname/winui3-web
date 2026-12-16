import { css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { onChildrenChange } from "../internal/children.js";

interface PivotEntry {
  heading: string;
  element: WinUIPivotItem;
}

const trueUnlessFalse = {
  fromAttribute: (value: string | null) => value === null || value !== "false",
};

/**
 * `winui-pivot`: the tabbed pages control WinUI inherits from UWP.
 *
 * Pivot_themeresources.xaml: a 48px header row (the header item style sets Height 48), headers at
 * `PivotHeaderItemFontSize` 24 with `PivotItemMargin` 12,0,12,0, and a 3px
 * `PivotHeaderItemSelectedPipeFill` (the accent) along the bottom, inset by 2. The pipe is a
 * child of the padded header grid, so it is also inset by the 12px side margins; its
 * `PivotHeaderItemSelectedPipeCornerRadius` is 1.5.
 *
 * Pivot_Partial.cpp: the header moves on Left/Right and on Home/End. RTL swaps the arrow keys;
 * static headers do not wrap, so disabling the carousel disables wrapping here too.
 */
@customElement("winui-pivot")
export class WinUIPivot extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
      }
      .headers {
        display: flex;
        align-items: stretch;
        height: 48px;
        overflow: hidden;
      }
      .header {
        position: relative;
        padding: 0 12px;
        border: 0;
        background: transparent;
        color: var(--winui-text-secondary);
        font-size: 24px;
        font-weight: 350;
        cursor: default;
        /* VisualTransition GeneratedDuration 0:0:0.33 between the selection states. */
        transition: color var(--winui-duration-medium) var(--winui-ease-standard);
        white-space: nowrap;
      }
      .header[aria-selected="true"] {
        color: var(--winui-text-primary);
      }
      .header::after {
        content: "";
        position: absolute;
        inset-inline-start: 12px;
        inset-inline-end: 12px;
        bottom: 2px;
        height: 3px;
        border-radius: 1.5px;
        background: var(--winui-accent);
        opacity: 0;
      }
      .header[aria-selected="true"]::after {
        opacity: 1;
      }
    `,
  ];

  /** Backwards-compatible name for SelectedIndex. */
  @property({ type: Number }) selected = 0;
  @property({
    type: Boolean,
    attribute: "is-header-items-carousel-enabled",
    converter: trueUnlessFalse,
  })
  isHeaderItemsCarouselEnabled = true;
  @state() private entries: PivotEntry[] = [];

  @property({ attribute: false })
  get selectedIndex() {
    return this.selected;
  }
  set selectedIndex(index: number) {
    this.select(index);
  }

  @property({ attribute: false })
  get selectedItem(): WinUIPivotItem | null {
    return this.entries[this.selected]?.element ?? null;
  }
  set selectedItem(item: WinUIPivotItem | null) {
    const index = this.entries.findIndex((entry) => entry.element === item);
    if (index < 0) throw new RangeError("selectedItem must belong to the Pivot");
    this.select(index);
  }

  @property({ attribute: false })
  get items(): WinUIPivotItem[] {
    return this.entries.map((entry) => entry.element);
  }
  set items(items: WinUIPivotItem[]) {
    for (const item of this.items) item.remove();
    this.append(...items);
    this.readItems();
  }

  protected override render() {
    return html`
      <div class="headers" part="headers" role="tablist" @keydown=${this.onKeyDown}>
        ${this.entries.map(
          (entry, index) => html`
            <button
              class="header"
              role="tab"
              aria-selected=${String(index === this.selected)}
              tabindex=${index === this.selected ? "0" : "-1"}
              @click=${() => this.select(index)}
            >
              ${entry.heading}
            </button>
          `,
        )}
      </div>
      <div class="content" part="content"><slot></slot></div>
    `;
  }

  protected override willUpdate() {
    if (!this.hasUpdated) this.readItems();
  }

  protected override firstUpdated() {
    onChildrenChange(this, () => this.readItems());
  }

  protected override updated(changed: Map<PropertyKey, unknown>) {
    if (changed.has("selected") || changed.has("entries")) this.syncVisibility();
  }

  private readItems() {
    const entries = [...this.children]
      .filter((item): item is WinUIPivotItem => item.tagName === "WINUI-PIVOT-ITEM")
      .map((item) => ({
        heading: item.header || item.getAttribute("heading") || "",
        element: item,
      }));
    if (!entries.length) this.selected = 0;
    else if (this.selected >= entries.length) this.selected = entries.length - 1;
    this.entries = entries;
    this.syncVisibility();
  }

  private syncVisibility() {
    this.entries.forEach((entry, index) => {
      entry.element.hidden = index !== this.selected;
    });
  }

  private select(index: number) {
    if (!Number.isInteger(index) || index < 0 || index >= this.entries.length) {
      throw new RangeError("selectedIndex is outside the Pivot Items collection");
    }
    if (index === this.selected) return;
    this.selected = index;
    this.syncVisibility();
    this.dispatchEvent(
      new CustomEvent("selection-change", { detail: index, bubbles: true, composed: true }),
    );
  }

  /* Pivot_Partial.cpp OnHeaderKeyDown: swap arrows under RTL and handle only actual movement. */
  private onKeyDown = (event: KeyboardEvent) => {
    if (!this.entries.length) return;
    let key = event.key;
    if (this.dir === "rtl") {
      if (key === "ArrowLeft") key = "ArrowRight";
      else if (key === "ArrowRight") key = "ArrowLeft";
    }
    const wrap = this.isHeaderItemsCarouselEnabled;
    const last = this.entries.length - 1;
    let next = this.selected;
    if (key === "ArrowRight") {
      if (this.selected < last) next++;
      else if (wrap) next = 0;
    } else if (key === "ArrowLeft") {
      if (this.selected > 0) next--;
      else if (wrap) next = last;
    } else if (key === "Home") next = 0;
    else if (key === "End") next = last;
    else return;
    if (next === this.selected) return;
    event.preventDefault();
    this.select(next);
    this.renderRoot.querySelectorAll<HTMLElement>(".header")[next]?.focus();
  };
}

/** One pivot page; Header names its tab and its content is the default slot. */
@customElement("winui-pivot-item")
export class WinUIPivotItem extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        /* PivotItem.Margin = PivotItemMargin 12,0,12,0. */
        margin: 0 12px;
      }
      :host([hidden]) {
        display: none;
      }
    `,
  ];

  @property() header = "";

  protected override render() {
    return html`<slot></slot>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-pivot": WinUIPivot;
    "winui-pivot-item": WinUIPivotItem;
  }
}
