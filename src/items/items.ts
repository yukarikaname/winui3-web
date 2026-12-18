import { css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { onChildrenChange } from "../internal/children.js";

/**
 * `winui-items-repeater`: a layout container with measured virtualization and item templates.
 */
@customElement("winui-items-repeater")
export class WinUIItemsRepeater extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        overflow: auto;
      }
      .items {
        display: flex;
        flex-direction: column;
        gap: var(--repeater-spacing, 0);
      }
      :host([layout="wrap"]) .items {
        flex-direction: row;
        flex-wrap: wrap;
      }
      :host([layout="horizontal"]) .items {
        flex-direction: row;
      }
      :host([layout="uniform-grid"]) .items {
        display: grid;
        grid-template-columns: repeat(var(--repeater-columns, 3), minmax(0, 1fr));
      }
      .spacer {
        flex: none;
        pointer-events: none;
      }
    `,
  ];

  @property({ reflect: true }) layout = "stack";
  @property({ type: Number }) spacing = 0;
  @property({ type: Number }) columns = 3;
  @property({ attribute: false }) items: unknown[] = [];
  @property({ attribute: "item-template" }) itemTemplate: string | ((data: unknown) => unknown) =
    "";
  /** ViewportManager defaults: two viewport lengths, one on each side. */
  @property({ type: Number, attribute: "horizontal-cache-length" }) horizontalCacheLength = 2;
  @property({ type: Number, attribute: "vertical-cache-length" }) verticalCacheLength = 2;
  @state() private range = { start: 0, end: 1 };
  private itemSize = 0;
  private resizeObserver?: ResizeObserver;

  protected override firstUpdated() {
    this.addEventListener("scroll", () => this.realize());
    this.resizeObserver = new ResizeObserver(() => this.realize());
    this.resizeObserver.observe(this);
    this.realize();
  }

  override disconnectedCallback() {
    this.resizeObserver?.disconnect();
    super.disconnectedCallback();
  }

  protected override updated(changed: Map<PropertyKey, unknown>) {
    this.style.setProperty("--repeater-spacing", this.spacing + "px");
    this.style.setProperty("--repeater-columns", String(this.columns));
    if (
      changed.has("items") ||
      changed.has("layout") ||
      changed.has("horizontalCacheLength") ||
      changed.has("verticalCacheLength")
    ) {
      this.realize();
    }
  }

  private realize() {
    if (!this.items.length) {
      if (this.range.start !== 0 || this.range.end !== 0) this.range = { start: 0, end: 0 };
      return;
    }
    const first = this.renderRoot.querySelector<HTMLElement>(".repeater-item");
    if (first) {
      const rect = first.getBoundingClientRect();
      const measured = this.layout === "horizontal" ? rect.width : rect.height;
      if (measured > 0) this.itemSize = measured + this.spacing;
    }
    // The first item is only an initial estimate until its real box can be measured.
    const size = this.itemSize || 40;
    const horizontal = this.layout === "horizontal";
    const viewport = horizontal ? this.clientWidth : this.clientHeight;
    const scroll = horizontal ? this.scrollLeft : this.scrollTop;
    const visibleCount = Math.max(1, Math.ceil(viewport / size));
    const visibleStart = Math.max(0, Math.floor(scroll / size));
    const cacheLength = horizontal ? this.horizontalCacheLength : this.verticalCacheLength;
    const cacheCount = Math.ceil((cacheLength * visibleCount) / 2);
    const start = Math.max(0, visibleStart - cacheCount);
    const end = Math.min(this.items.length, visibleStart + visibleCount + cacheCount);
    if (start !== this.range.start || end !== this.range.end) this.range = { start, end };
  }

  protected override render() {
    const size = this.itemSize || 40;
    const before = this.range.start * size;
    const after = Math.max(0, this.items.length - this.range.end) * size;
    return html`<div class="items" role="list">
      <div class="spacer" style="height:${before}px" aria-hidden="true"></div>
      <slot></slot>
      ${this.items
        .slice(this.range.start, this.range.end)
        .map(
          (data) =>
            html`<div class="repeater-item" role="listitem">
              ${typeof this.itemTemplate === "function" ? this.itemTemplate(data) : String(data)}
            </div>`,
        )}
      <div class="spacer" style="height:${after}px" aria-hidden="true"></div>
    </div>`;
  }
}

/**
 * `winui-items-view`: ItemsView selection, invocation and keyboard navigation over its items.
 */
@customElement("winui-items-view")
export class WinUIItemsView extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
      }
      .items {
        display: flex;
        flex-direction: column;
      }
      /* ItemContainer is not ListViewItem: no list row padding or 40px minimum. */
      .items > winui-list-view-item {
        min-height: 0;
        padding: 0;
      }
      :host([layout="uniform-grid"]) .items {
        display: grid;
        grid-template-columns: repeat(auto-fill, 96px);
        gap: 8px;
      }
      :host([layout="wrap"]) .items {
        flex-direction: row;
        flex-wrap: wrap;
        gap: 4px;
      }
      /* Iconography's tag DataTemplate: MinHeight 24, Padding 8,2, CornerRadius 12. */
      :host([layout="wrap"]) .items > winui-list-view-item {
        min-height: 24px;
        padding: 2px 8px;
        border: 1px solid var(--winui-card-stroke);
        border-radius: 12px;
        background: var(--winui-card-fill);
        color: var(--winui-text-secondary);
        font-size: var(--winui-text-caption, 12px);
        line-height: var(--winui-leading-caption, 16px);
      }
    `,
  ];

  @property({ type: Boolean, attribute: "is-item-invoked-enabled" }) isItemInvokedEnabled = false;
  /** UniformGridLayout and WrapLayout spacing used by the Gallery's Iconography page. */
  @property({ reflect: true }) layout = "stack";
  /** UniformGridLayout: zero keeps Iconography's auto-fill 96px tracks. */
  @property({ type: Number }) columns = 0;
  @property({ type: Number, attribute: "min-column-spacing" }) minColumnSpacing = 8;
  @property({ type: Number, attribute: "min-row-spacing" }) minRowSpacing = 8;
  @property({ attribute: false }) items: unknown[] = [];
  @property({ attribute: "item-template" }) itemTemplate: string | ((data: unknown) => unknown) =
    "";
  @property({ attribute: "selection-mode" }) selectionMode = "Single";
  /** KeyboardNavigationMode: Local=0, Cycle=1, Once=2. */
  @property({ attribute: "tab-focus-navigation" }) tabFocusNavigation = "local";
  private anchor = 0;

  protected override firstUpdated() {
    this.addEventListener("click", this.onClick);
    this.addEventListener("dblclick", this.onDoubleClick);
    this.addEventListener("keydown", this.onKeyDown);
    this.syncItems();
    onChildrenChange(this, () => this.syncItems());
  }

  protected override updated(changed: Map<PropertyKey, unknown>) {
    const container = this.renderRoot.querySelector<HTMLElement>(".items");
    if (container) {
      container.style.gridTemplateColumns =
        this.columns > 0 ? "repeat(" + this.columns + ", minmax(0, 1fr))" : "";
      if (this.layout === "uniform-grid") {
        container.style.gap = this.minRowSpacing + "px " + this.minColumnSpacing + "px";
      } else {
        container.style.removeProperty("gap");
      }
    }
    if (changed.has("items") || changed.has("tabFocusNavigation") || changed.has("selectionMode")) {
      const cleared =
        changed.has("selectionMode" as PropertyKey) &&
        this.selectionMode.toLowerCase() === "none" &&
        this.elements().some((item) => item.hasAttribute("selected"));
      this.syncItems();
      if (cleared) this.notifySelection();
    }
  }

  private elements(): HTMLElement[] {
    return [
      ...this.querySelectorAll<HTMLElement>("winui-list-view-item"),
      ...this.renderRoot.querySelectorAll<HTMLElement>("winui-list-view-item"),
    ];
  }

  private syncItems() {
    const items = this.elements();
    const mode = this.tabFocusNavigation.toLowerCase();
    const active = items.find((item) => item.matches(":focus")) ?? items[0];
    for (const item of items) {
      item.setAttribute("role", "listitem");
      item.setAttribute("aria-selected", String(item.hasAttribute("selected")));
      item.tabIndex = mode === "local" || mode === "cycle" || item === active ? 0 : -1;
      if (this.selectionMode.toLowerCase() === "none") this.setSelected(item, false);
    }
  }

  private setSelected(item: HTMLElement, value: boolean) {
    item.toggleAttribute("selected", value);
    (item as any).selected = value;
  }

  private index(item: HTMLElement) {
    return this.elements().indexOf(item);
  }

  get currentItemIndex() {
    return this.elements().findIndex((item) => item.hasAttribute("selected"));
  }

  /** ItemsView.SelectedItems, independent of whether items are slotted or template-rendered. */
  get selectedItems(): HTMLElement[] {
    return this.elements().filter((item) => item.hasAttribute("selected"));
  }

  /** ItemsView.Select: Single selection plus the matching SelectionChanged notification. */
  select(index: number) {
    if (this.selectionMode.toLowerCase() === "none") return;
    const items = this.elements();
    if (index < 0 || index >= items.length) return;
    for (const item of items) this.setSelected(item, this.index(item) === index);
    this.syncItems();
    this.notifySelection();
  }

  private notifySelection() {
    this.dispatchEvent(
      new CustomEvent("selection-change", {
        detail: this.currentItemIndex,
        bubbles: true,
        composed: true,
      }),
    );
  }

  private eventItem(event: Event): HTMLElement | null {
    return (
      event
        .composedPath()
        .find(
          (node): node is HTMLElement =>
            node instanceof HTMLElement && node.tagName === "WINUI-LIST-VIEW-ITEM",
        ) ?? null
    );
  }

  private onClick = (event: MouseEvent) => {
    const item = this.eventItem(event);
    if (!item) return;
    const mode = this.selectionMode.toLowerCase();
    const index = this.index(item);
    if (mode === "extended" && event.shiftKey) {
      const [start, end] = [Math.min(this.anchor, index), Math.max(this.anchor, index)];
      this.elements().forEach((entry, position) =>
        this.setSelected(entry, position >= start && position <= end),
      );
    } else if (mode === "multiple" || (mode === "extended" && (event.ctrlKey || event.metaKey))) {
      this.setSelected(item, !item.hasAttribute("selected"));
      this.anchor = index;
    } else if (mode !== "none") {
      for (const entry of this.elements()) this.setSelected(entry, entry === item);
      this.anchor = index;
    }
    this.syncItems();
    if (mode !== "none") this.notifySelection();
    // ItemsView.cpp: None invokes on Tap; the selectable modes invoke on DoubleTap.
    if (this.isItemInvokedEnabled && mode === "none") {
      this.dispatchEvent(
        new CustomEvent("item-invoked", {
          detail: this.items[this.index(item)] ?? item,
          bubbles: true,
          composed: true,
        }),
      );
    }
  };

  private invoke(item: HTMLElement) {
    this.dispatchEvent(
      new CustomEvent("item-invoked", {
        detail: this.items[this.index(item)] ?? item,
        bubbles: true,
        composed: true,
      }),
    );
  }

  private onDoubleClick = (event: MouseEvent) => {
    if (!this.isItemInvokedEnabled || this.selectionMode.toLowerCase() === "none") return;
    const item = this.eventItem(event);
    if (item) this.invoke(item);
  };

  private onKeyDown = (event: KeyboardEvent) => {
    const items = this.elements();
    if (!items.length) return;
    const current = items.find((item) => item.matches(":focus")) ?? items[0];
    const index = items.indexOf(current);
    if (event.key === "Tab" && this.tabFocusNavigation.toLowerCase() === "cycle") {
      if (!event.shiftKey && index === items.length - 1) {
        event.preventDefault();
        items[0].focus();
      } else if (event.shiftKey && index === 0) {
        event.preventDefault();
        items[items.length - 1].focus();
      }
      return;
    }
    let next: HTMLElement | undefined;
    if (event.key === "ArrowDown") next = items[Math.min(items.length - 1, index + 1)];
    else if (event.key === "ArrowUp") next = items[Math.max(0, index - 1)];
    else if (event.key === "Home") next = items[0];
    else if (event.key === "End") next = items[items.length - 1];
    else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      current.click();
      // ItemsView.cpp: Space is selection-only outside None; Enter invokes in every mode.
      if (
        event.key === "Enter" &&
        this.isItemInvokedEnabled &&
        this.selectionMode.toLowerCase() !== "none"
      ) {
        this.invoke(current);
      }
      return;
    } else if (
      (event.ctrlKey || event.metaKey) &&
      event.key.toLowerCase() === "a" &&
      this.selectionMode.toLowerCase() === "extended"
    ) {
      event.preventDefault();
      for (const item of items) this.setSelected(item, true);
      this.syncItems();
      return;
    } else return;
    event.preventDefault();
    next?.focus();
    this.syncItems();
  };

  protected override render() {
    return html`<div class="items" role="list">
      <slot></slot>
      ${this.items.map(
        (data) =>
          html`<winui-list-view-item>
            ${typeof this.itemTemplate === "function" ? this.itemTemplate(data) : String(data)}
          </winui-list-view-item>`,
      )}
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-items-repeater": WinUIItemsRepeater;
    "winui-items-view": WinUIItemsView;
  }
}
