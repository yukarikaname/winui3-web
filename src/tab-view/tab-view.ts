import { css, html, nothing } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { onChildrenChange } from "../internal/children.js";
import { iconMarkup, iconNameForGlyph } from "../internal/icons.js";

/* Fluent System Icons add_20_regular (MIT): the library's substitute for Segoe's E710. */
const addGlyph =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20"><path d="M10 2.5C10.2761 2.5 10.5 2.72386 10.5 3V9.5H17C17.2761 9.5 17.5 9.72386 17.5 10C17.5 10.2761 17.2761 10.5 17 10.5H10.5V17C10.5 17.2761 10.2761 17.5 10 17.5C9.72386 17.5 9.5 17.2761 9.5 17V10.5H3C2.72386 10.5 2.5 10.2761 2.5 10C2.5 9.72386 2.72386 9.5 3 9.5H9.5V3C9.5 2.72386 9.72386 2.5 10 2.5Z"/></svg>';

interface TabEntry {
  heading: string;
  icon: string;
  iconSrc: string;
  element: HTMLElement;
}

/* TabView booleans default to true, so the XAML spelling "false" must survive the attribute. */
const trueUnlessFalse = {
  fromAttribute: (value: string | null) => value !== "false",
  toAttribute: (value: boolean) => (value ? "" : "false"),
};

/**
 * `winui-tab-view`: a strip of tabs over a content area.
 *
 * TabView_themeresources.xaml: an item is at least `TabViewItemMinHeight` 32 tall and between
 * `TabViewItemMinWidth` 100 and `TabViewItemMaxWidth` 240 wide, with a 12px header and
 * `TabViewItemHeaderPaddingWithoutCloseButton` 8,3,8,3 (8,3,4,3 once the
 * `TabViewItemHeaderCloseButtonWidth` 32 close button shows). The strip itself carries
 * `TabViewHeaderPadding` 0,8,0,0.
 *
 * A close click only raises `tab-close-requested`; the page removes the item, as in
 * TabViewPage.xaml.cs, and TabView.cpp:764 then selects the tab that took its index. The add
 * button raises `add-tab-button-click` for the same reason.
 */
@customElement("winui-tab-view")
export class WinUITabView extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
      }
      .strip {
        display: flex;
        align-items: flex-end;
        padding-top: 8px;
        border-bottom: 1px solid var(--winui-card-stroke);
      }
      .tabs {
        display: flex;
        flex: 1 1 auto;
        align-items: stretch;
        min-width: 0;
        overflow-x: auto;
        overflow-y: hidden;
        scrollbar-width: none;
      }
      .tabs::-webkit-scrollbar {
        display: none;
      }
      .tab {
        position: relative;
        display: flex;
        flex: 0 1 auto;
        align-items: center;
        min-width: 100px;
        max-width: 240px;
        min-height: 32px;
        padding: 3px 8px;
        border: 1px solid transparent;
        border-bottom: 0;
        border-radius: 8px 8px 0 0;
        background: transparent;
        color: var(--winui-text-secondary);
        font-size: 12px;
        cursor: default;
        transition:
          background var(--winui-duration-faster) var(--winui-ease-standard),
          border-color var(--winui-duration-faster) var(--winui-ease-standard),
          color var(--winui-duration-faster) var(--winui-ease-standard);
      }
      :host([tab-width-mode="equal" i]) .tab {
        flex: 1 1 0;
      }
      :host([tab-width-mode="compact" i]) .tab:not([aria-selected="true"]) {
        flex: 0 0 32px;
        min-width: 32px;
        max-width: 32px;
      }
      :host([tab-width-mode="compact" i]) .tab:not([aria-selected="true"]) .label {
        display: none;
      }
      .tab-icon {
        flex: none;
        font-size: 16px;
      }
      .tab-icon img {
        display: block;
        width: 16px;
        height: 16px;
      }
      .strip-header,
      .strip-footer {
        display: flex;
        flex: none;
        align-items: center;
      }
      .strip-header:empty,
      .strip-footer:empty {
        display: none;
      }
      /* TabView_themeresources.xaml:9 names LayerOnMicaBaseAltFillColorSecondary for the
         hovered header -- the family's no-Mica fallback, one alpha step from
         SubtleFillColorSecondary in light (#0A000000 against #09000000,
         Common_themeresources_any.xaml:269 and 230) and identical in dark (:65 and 26), so
         the hover keeps the subtle fill. The pressed header (:10,13 --
         LayerOnMicaBaseAltFillColorDefault and TextFillColorTertiary) and the pressed close
         button (:48, SubtleFillColorTertiary) stay out for the same reason: their colours
         live only in that untokened family, and a transient press does not justify inlining
         rgba values a token should carry. Only unselected tabs press at all --
         PressedSelected repeats Selected's setters verbatim (TabView.xaml:373-391). */
      .tab:not([aria-selected="true"]):hover {
        background: var(--winui-subtle-fill-secondary);
      }
      .tab[aria-selected="true"] {
        background: var(--winui-solid-tertiary);
        border-color: var(--winui-card-stroke);
        color: var(--winui-text-primary);
      }
      /* TabView.xaml: the selected header moves to SemiBold. */
      .tab[aria-selected="true"] .label {
        font-weight: 600;
      }
      .label {
        min-width: 0;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
      }
      .close {
        display: grid;
        flex: none;
        place-items: center;
        width: 32px;
        height: 24px;
        margin: 0 -4px 0 4px;
        padding: 0;
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: inherit;
        cursor: default;
      }
      .close:hover {
        background: var(--winui-subtle-fill-secondary);
      }
      .close .icon {
        font-size: 12px;
      }
      /* OnPointerOver keeps the button only on the selected or hovered tab (TabViewItem.cpp:251). */
      :host([close-button-overlay-mode="on-pointer-over"])
        .tab:not(:hover):not([aria-selected="true"])
        .close {
        display: none;
      }
      .scroll-container.previous {
        padding: 0 3px 3px 8px;
      }
      .scroll-container.next {
        padding: 0 8px 3px 3px;
      }
      .scroll-button {
        display: grid;
        place-items: center;
        width: 32px;
        height: 24px;
        padding: 0;
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: var(--winui-text-secondary);
        cursor: default;
      }
      .scroll-button:hover {
        background: var(--winui-subtle-fill-secondary);
      }
      .scroll-button:active {
        background: var(--winui-subtle-fill-tertiary);
      }
      .scroll-button:disabled {
        background: transparent;
        color: var(--winui-text-disabled);
      }
      .scroll-button .icon {
        font-size: 8px;
      }
      .add {
        padding: 0 0 3px 3px;
      }
      .add-button {
        display: grid;
        place-items: center;
        width: 32px;
        height: 24px;
        padding: 0;
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: var(--winui-text-primary);
        cursor: default;
      }
      .add-button:hover {
        background: var(--winui-subtle-fill-secondary);
      }
      .add-button:active {
        background: var(--winui-subtle-fill-tertiary);
      }
      .add-button .icon {
        font-size: 12px;
      }
      .strip > [hidden] {
        display: none;
      }
    `,
  ];

  @property({ type: Number }) selected = 0;
  @property({ attribute: false })
  get tabItems(): HTMLElement[] {
    return [...this.querySelectorAll<HTMLElement>("winui-tab-view-item")];
  }
  set tabItems(items: HTMLElement[]) {
    for (const item of this.tabItems) item.remove();
    this.append(...items);
    this.readItems();
  }
  @property({ attribute: "tab-item-template" }) itemTemplate:
    string | ((data: unknown) => unknown) = "";
  @property({ attribute: false }) tabStripHeader: HTMLElement | null = null;
  @property({ attribute: false }) tabStripFooter: HTMLElement | null = null;
  @property({ attribute: "tab-width-mode", reflect: true }) tabWidthMode = "SizeToContent";
  @property({
    type: Boolean,
    attribute: "is-add-tab-button-visible",
    converter: trueUnlessFalse,
  })
  isAddTabButtonVisible = true;
  /* "auto" and "always" both show every closable tab's button; see TabViewItem.cpp:251. */
  @property({ reflect: true, attribute: "close-button-overlay-mode" })
  closeButtonOverlayMode: "auto" | "on-pointer-over" | "always" = "auto";

  @state() private entries: TabEntry[] = [];
  @state() private scrollable = false;
  @state() private canScrollBack = false;
  @state() private canScrollForward = false;

  private resizeObserver?: ResizeObserver;

  protected override render() {
    return html`
      <div class="strip" part="strip">
        <div class="strip-header" part="strip-header">
          ${this.tabStripHeader}<slot name="tab-strip-header"></slot>
        </div>
        <div class="scroll-container previous" ?hidden=${!this.scrollable}>
          <button
            class="scroll-button"
            aria-label="Scroll tabs left"
            ?disabled=${!this.canScrollBack}
            @click=${() => this.scrollStrip(-50)}
          >
            <span class="icon">${unsafeSVG(iconMarkup("ChevronLeft"))}</span>
          </button>
        </div>
        <div class="tabs" role="tablist" @keydown=${this.onKeyDown} @scroll=${this.onScroll}>
          ${this.entries.map((entry, index) => this.renderTab(entry, index))}
        </div>
        <div class="scroll-container next" ?hidden=${!this.scrollable}>
          <button
            class="scroll-button"
            aria-label="Scroll tabs right"
            ?disabled=${!this.canScrollForward}
            @click=${() => this.scrollStrip(50)}
          >
            <span class="icon">${unsafeSVG(iconMarkup("ChevronRight"))}</span>
          </button>
        </div>
        <div class="add" ?hidden=${!this.isAddTabButtonVisible}>
          <button class="add-button" aria-label="New tab" @click=${this.onAddTab}>
            <span class="icon">${unsafeSVG(addGlyph)}</span>
          </button>
        </div>
        <div class="strip-footer" part="strip-footer">
          ${this.tabStripFooter}<slot name="tab-strip-footer"></slot>
        </div>
      </div>
      <div class="content" part="content"><slot></slot></div>
    `;
  }

  private renderTab(entry: TabEntry, index: number) {
    const closable = (entry.element as WinUITabViewItem).isClosable;
    return html`
      <div
        class="tab"
        role="tab"
        aria-selected=${String(index === this.selected)}
        tabindex=${index === this.selected ? "0" : "-1"}
        @click=${() => this.select(index)}
      >
        ${
          entry.iconSrc
            ? html`<img class="tab-icon" src=${entry.iconSrc} alt="" />`
            : entry.icon
              ? html`<span class="tab-icon icon" aria-hidden="true"
                  >${unsafeSVG(iconMarkup(iconNameForGlyph(entry.icon)))}</span
                >`
              : null
        }
        <span class="label"
          >${
            typeof this.itemTemplate === "function"
              ? this.itemTemplate(entry.element)
              : entry.heading
          }</span
        >
        ${
          closable
            ? html`<button
                class="close"
                tabindex="-1"
                aria-label="Close"
                @click=${(event: Event) => this.requestClose(index, event)}
              >
                <span class="icon">${unsafeSVG(iconMarkup("Cancel"))}</span>
              </button>`
            : nothing
        }
      </div>
    `;
  }

  protected override firstUpdated() {
    this.readItems();
    onChildrenChange(this, () => this.readItems());
    this.resizeObserver = new ResizeObserver(() => this.measureOverflow());
    this.resizeObserver.observe(this);
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this.resizeObserver?.disconnect();
  }

  protected override updated() {
    if (this.selected > this.entries.length - 1) {
      this.selected = Math.max(0, this.entries.length - 1);
    }
    this.entries.forEach((entry, index) => {
      entry.element.hidden = index !== this.selected;
    });
    this.measureOverflow();
  }

  /* Keep the selected tab across removals and pick the successor of a closed tab. */
  private readItems() {
    const items = [...this.querySelectorAll<HTMLElement>("winui-tab-view-item")];
    const previous = this.entries[this.selected]?.element;
    const closedIndex = this.selected;
    this.entries = items.map((element) => ({
      heading: element.getAttribute("heading") ?? "",
      icon: element.getAttribute("icon") ?? "",
      iconSrc: element.getAttribute("icon-src") ?? "",
      element,
    }));
    if (previous && items.includes(previous)) {
      this.selected = items.indexOf(previous);
    } else if (previous) {
      /* TabView.cpp: OnItemsChanged selects the closest tab to the removed index. */
      this.selected = Math.min(closedIndex, Math.max(0, items.length - 1));
      if (items.length) {
        this.dispatchEvent(
          new CustomEvent("selection-change", {
            detail: this.selected,
            bubbles: true,
            composed: true,
          }),
        );
      }
    }
  }

  private select(index: number) {
    this.selected = index;
    this.dispatchEvent(
      new CustomEvent("selection-change", { detail: index, bubbles: true, composed: true }),
    );
  }

  private requestClose(index: number, event: Event) {
    event.stopPropagation();
    const entry = this.entries[index];
    if (!entry) return;
    this.dispatchEvent(
      new CustomEvent("tab-close-requested", {
        detail: { index, tab: entry.element },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private onAddTab = () => {
    this.dispatchEvent(new CustomEvent("add-tab-button-click", { bubbles: true, composed: true }));
  };

  private scrollStrip(delta: number) {
    this.renderRoot.querySelector<HTMLElement>(".tabs")?.scrollBy({ left: delta });
  }

  private onScroll = () => this.measureOverflow();

  /* TabView.cpp: the 32x24 scroll buttons exist only while the strip overflows and step 50px. */
  private measureOverflow() {
    const tabs = this.renderRoot.querySelector<HTMLElement>(".tabs");
    if (!tabs) return;
    const scrollable = tabs.scrollWidth > tabs.clientWidth + 1;
    const back = scrollable && tabs.scrollLeft > 0.5;
    const forward = scrollable && tabs.scrollLeft + tabs.clientWidth < tabs.scrollWidth - 0.5;
    if (scrollable !== this.scrollable) this.scrollable = scrollable;
    if (back !== this.canScrollBack) this.canScrollBack = back;
    if (forward !== this.canScrollForward) this.canScrollForward = forward;
  }

  private onKeyDown = (event: KeyboardEvent) => {
    if (!this.entries.length) return;
    let next = this.selected;
    if (event.key === "ArrowRight") next = (this.selected + 1) % this.entries.length;
    else if (event.key === "ArrowLeft")
      next = (this.selected - 1 + this.entries.length) % this.entries.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = this.entries.length - 1;
    else return;
    event.preventDefault();
    this.select(next);
    const tabs = this.renderRoot.querySelectorAll<HTMLElement>(".tab");
    tabs[next]?.focus();
    tabs[next]?.scrollIntoView({ block: "nearest", inline: "nearest" });
  };
}

/** One tab page; the slot is its content. */
@customElement("winui-tab-view-item")
export class WinUITabViewItem extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
      }
      :host([hidden]) {
        display: none;
      }
    `,
  ];

  /* TabView.idl: IsClosable defaults to true. */
  @property({ type: Boolean, attribute: "is-closable", converter: trueUnlessFalse })
  isClosable = true;

  /** The item's light DOM is the selected page, not an unnamed unslotted fragment. */
  protected override render() {
    return html`<slot></slot>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-tab-view": WinUITabView;
    "winui-tab-view-item": WinUITabViewItem;
  }
}
