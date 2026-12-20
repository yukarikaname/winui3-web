import { css, html, type PropertyValues } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";

type Range = { start: number; end: number };
type Rect = { x: number; y: number; width: number; height: number };

/**
 * `winui-items-repeater`: fixed-extent StackLayout, UniformGridLayout, FlowLayout and the
 * Gallery's ActivityFeedLayout. This is not a general variable-size virtualizing layout.
 * ViewportManager.cpp inflates the visible window by the two cache lengths on each side.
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
      :host([external-viewport]) {
        overflow: visible;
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
      :host([layout="uniform-grid"]) .items,
      :host([layout="flow"]) .items,
      :host([layout="activity-feed"]) .items {
        position: relative;
        display: block;
      }
      :host([layout="uniform-grid"]) .repeater-item,
      :host([layout="flow"]) .repeater-item,
      :host([layout="activity-feed"]) .repeater-item {
        position: absolute;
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
  @property({ type: Number, attribute: "min-item-width" }) minItemWidth = 0;
  @property({ type: Number, attribute: "min-item-height" }) minItemHeight = 0;
  @property({ type: Number, attribute: "item-width" }) itemWidth = 0;
  @property({ type: Number, attribute: "item-height" }) itemHeight = 0;
  @property({ type: Number, attribute: "line-spacing" }) lineSpacing = 0;
  /** FlowLayout.Orientation: Horizontal flows in rows and scrolls vertically. */
  @property({ reflect: true }) orientation = "Horizontal";
  /** FlowLayout.LineAlignment, applied to complete and partial lines alike. */
  @property({ attribute: "line-alignment" }) lineAlignment = "Start";
  @property({ attribute: false }) items: unknown[] = [];
  @property({ attribute: "item-template" }) itemTemplate:
    string | ((data: unknown, index: number) => unknown) = "";
  /** Web adaptation: the HTMLElement that supplies ScrollViewer's viewport. */
  @property({ attribute: false }) viewport: HTMLElement | null = null;
  /** ViewportManager defaults: two viewport lengths, one on each side. */
  @property({ type: Number, attribute: "horizontal-cache-length" }) horizontalCacheLength = 2;
  @property({ type: Number, attribute: "vertical-cache-length" }) verticalCacheLength = 2;
  @state() private range: Range = { start: 0, end: 1 };
  private itemSize = 0;
  private measuredWidth = 0;
  private measuredHeight = 0;
  private resizeObserver?: ResizeObserver;
  private listenedViewport: HTMLElement | null = null;
  private scrollFrame = 0;
  private realized = new Map<number, HTMLElement>();

  protected override firstUpdated() {
    this.addEventListener("scroll", this.onScroll);
    this.resizeObserver = new ResizeObserver(() => {
      this.realize();
      // A width change alters columns and absolute rectangles even when the realized range does not.
      this.requestUpdate();
    });
    this.resizeObserver.observe(this);
    this.syncViewport();
    this.realize();
  }

  override disconnectedCallback() {
    this.resizeObserver?.disconnect();
    this.listenedViewport?.removeEventListener("scroll", this.onScroll);
    this.listenedViewport = null;
    if (this.scrollFrame) cancelAnimationFrame(this.scrollFrame);
    super.disconnectedCallback();
  }

  protected override updated(changed: PropertyValues) {
    this.style.setProperty("--repeater-spacing", this.spacing + "px");
    if (changed.has("viewport")) this.syncViewport();
    if (
      changed.has("items") ||
      changed.has("itemTemplate") ||
      changed.has("layout") ||
      changed.has("columns") ||
      changed.has("minItemWidth") ||
      changed.has("minItemHeight") ||
      changed.has("itemWidth") ||
      changed.has("itemHeight") ||
      changed.has("spacing") ||
      changed.has("lineSpacing") ||
      changed.has("orientation") ||
      changed.has("lineAlignment") ||
      changed.has("horizontalCacheLength") ||
      changed.has("verticalCacheLength")
    ) {
      this.realize();
    }
    this.notifyRealizedElements();
  }

  /** ItemsRepeater.GetElementIndex for an element inside a realized item template. */
  getElementIndex(element: Element): number {
    const item = element.closest(".repeater-item");
    return item ? Number(item.getAttribute("data-index")) : -1;
  }

  /** ItemsRepeater.TryGetElement; null means that the index is outside the realized range. */
  tryGetElement(index: number): HTMLElement | null {
    return this.renderRoot.querySelector<HTMLElement>(`.repeater-item[data-index="${index}"]`);
  }

  get realizedElementCount(): number {
    return this.renderRoot.querySelectorAll(".repeater-item").length;
  }

  private onScroll = () => {
    if (this.scrollFrame) return;
    this.scrollFrame = requestAnimationFrame(() => {
      this.scrollFrame = 0;
      // Coalesce native and programmatic events; the final frame owns the realized range.
      this.realize();
    });
  };

  private syncViewport() {
    if (this.listenedViewport === this.viewport) return;
    this.listenedViewport?.removeEventListener("scroll", this.onScroll);
    if (this.listenedViewport) this.resizeObserver?.unobserve(this.listenedViewport);
    this.listenedViewport = this.viewport;
    if (this.listenedViewport) {
      // Native scroll anchoring moves the viewport again when an absolute realized range changes.
      // ViewportManager already owns that adjustment; the fixed extent must remain stable here.
      this.listenedViewport.style.overflowAnchor = "none";
    }
    this.listenedViewport?.addEventListener("scroll", this.onScroll, { passive: true });
    if (this.listenedViewport) this.resizeObserver?.observe(this.listenedViewport);
    this.toggleAttribute("external-viewport", !!this.viewport);
  }

  private constrained() {
    return !!this.viewport || !!(this.style.height || this.style.maxHeight);
  }

  private visibleWindow(horizontal: boolean) {
    const scroller = this.viewport ?? this;
    const viewport = horizontal ? scroller.clientWidth : scroller.clientHeight;
    if (!this.viewport) return { scroll: horizontal ? this.scrollLeft : this.scrollTop, viewport };
    const outer = this.viewport.getBoundingClientRect();
    const inner = this.getBoundingClientRect();
    return {
      scroll: Math.max(0, horizontal ? outer.left - inner.left : outer.top - inner.top),
      viewport,
    };
  }

  private measure() {
    const first = this.renderRoot.querySelector<HTMLElement>(".repeater-item");
    if (!first) return;
    const rect = first.getBoundingClientRect();
    if (rect.width > 0) this.measuredWidth = rect.width;
    if (rect.height > 0) this.measuredHeight = rect.height;
    const size = this.layout === "horizontal" ? rect.width : rect.height;
    if (size > 0) this.itemSize = size + this.spacing;
  }

  private setRange(start: number, end: number) {
    start = Math.max(0, Math.min(this.items.length, start));
    end = Math.max(start, Math.min(this.items.length, end));
    if (start !== this.range.start || end !== this.range.end) this.range = { start, end };
  }

  private realize() {
    if (!this.items.length) {
      this.setRange(0, 0);
      return;
    }
    if (!this.constrained()) {
      this.setRange(0, this.items.length);
      return;
    }
    this.measure();
    if (["uniform-grid", "flow", "activity-feed"].includes(this.layout)) {
      this.realizeLines();
      return;
    }
    const size = this.itemSize || 40;
    const horizontal = this.layout === "horizontal";
    const { scroll, viewport } = this.visibleWindow(horizontal);
    const visibleCount = Math.max(1, Math.ceil(viewport / size));
    // DOMRect subtraction can put an exact CSS pixel boundary a few 1/100000px below itself.
    const visibleStart = Math.max(0, Math.floor((scroll + 0.01) / size));
    const cacheLength = horizontal ? this.horizontalCacheLength : this.verticalCacheLength;
    const cacheCount = Math.ceil((cacheLength * visibleCount) / 2);
    this.setRange(visibleStart - cacheCount, visibleStart + visibleCount + cacheCount);
  }

  private lineMetrics() {
    const horizontal = this.layout !== "flow" || this.orientation === "Horizontal";
    const { viewport } = this.visibleWindow(!horizontal);
    const available = horizontal ? this.clientWidth : viewport;
    const width = this.itemWidth || this.minItemWidth || this.measuredWidth || 40;
    const height = this.itemHeight || this.minItemHeight || this.measuredHeight || 40;
    if (this.layout === "activity-feed") {
      return { horizontal: true, perLine: 3, width, height: 108, itemGap: 12, lineGap: 12 };
    }
    const itemGap = this.spacing;
    const lineGap = this.layout === "flow" ? this.lineSpacing : this.spacing;
    const cross = horizontal ? this.clientWidth : this.visibleWindow(false).viewport;
    const perLine = Math.max(
      1,
      this.layout === "uniform-grid" && this.columns > 0
        ? this.columns
        : Math.floor((cross + itemGap) / ((horizontal ? width : height) + itemGap)),
    );
    return { horizontal, perLine, width, height, itemGap, lineGap, available };
  }

  private realizeLines() {
    const metrics = this.lineMetrics();
    const mainSize = (metrics.horizontal ? metrics.height : metrics.width) + metrics.lineGap;
    const { scroll, viewport } = this.visibleWindow(!metrics.horizontal);
    const firstLine = Math.max(0, Math.floor((scroll + 0.01) / mainSize));
    const lines = Math.max(1, Math.ceil(viewport / mainSize));
    const cacheLength = metrics.horizontal ? this.verticalCacheLength : this.horizontalCacheLength;
    const cacheLines = Math.ceil((cacheLength * lines) / 2);
    this.setRange(
      (firstLine - cacheLines) * metrics.perLine,
      (firstLine + lines + cacheLines) * metrics.perLine,
    );
  }

  private alignedOffset(
    count: number,
    available: number,
    metrics: Rect & {
      itemGap: number;
    },
  ) {
    const used = count * metrics.width + Math.max(0, count - 1) * metrics.itemGap;
    const remaining = Math.max(0, available - used);
    switch (this.lineAlignment) {
      case "Center":
        return { start: remaining / 2, extra: 0 };
      case "SpaceBetween":
        return { start: 0, extra: count > 1 ? remaining / (count - 1) : 0 };
      case "SpaceEvenly":
        return { start: remaining / (count + 1), extra: remaining / (count + 1) };
      default:
        return { start: 0, extra: 0 };
    }
  }

  private rect(index: number): Rect {
    const metrics = this.lineMetrics();
    if (this.layout === "activity-feed") {
      const row = Math.floor(index / 3);
      const column = index % 3;
      const desired = Math.max(80, (this.clientWidth - 12 * 3) / 4);
      const wide = row % 2 === 0 ? column === 2 : column === 0;
      const precedingWide = row % 2 === 0 ? 0 : column > 0 ? 1 : 0;
      return {
        x: column * (desired + 12) + precedingWide * (desired + 12),
        y: row * 120,
        width: desired * (wide ? 2 : 1) + (wide ? 12 : 0),
        height: 108,
      };
    }
    const line = Math.floor(index / metrics.perLine);
    const column = index % metrics.perLine;
    const count = Math.min(metrics.perLine, this.items.length - line * metrics.perLine);
    const available = metrics.horizontal ? this.clientWidth : this.visibleWindow(false).viewport;
    const alignment =
      this.layout === "flow"
        ? this.alignedOffset(count, available, {
            ...metrics,
            itemGap: metrics.itemGap,
            x: 0,
            y: 0,
          })
        : { start: 0, extra: 0 };
    const width =
      this.layout === "uniform-grid"
        ? Math.max(1, (available - (metrics.perLine - 1) * metrics.itemGap) / metrics.perLine)
        : metrics.width;
    const crossSize = metrics.horizontal ? width : metrics.height;
    const cross = alignment.start + column * (crossSize + metrics.itemGap + alignment.extra);
    return {
      x: metrics.horizontal ? cross : line * (metrics.width + metrics.lineGap),
      y: metrics.horizontal ? line * (metrics.height + metrics.lineGap) : cross,
      width,
      height: metrics.height,
    };
  }

  private notifyRealizedElements() {
    const next = new Map<number, HTMLElement>();
    for (const element of this.renderRoot.querySelectorAll<HTMLElement>(".repeater-item")) {
      next.set(Number(element.dataset.index), element);
    }
    for (const [index, element] of this.realized) {
      if (!next.has(index)) {
        this.dispatchEvent(new CustomEvent("element-clearing", { detail: { index, element } }));
      }
    }
    for (const [index, element] of next) {
      if (!this.realized.has(index)) {
        this.dispatchEvent(new CustomEvent("element-prepared", { detail: { index, element } }));
      }
    }
    this.realized = next;
  }

  protected override render() {
    const size = this.itemSize || 40;
    const horizontal = this.layout === "horizontal";
    const before = this.range.start * size;
    const after = Math.max(0, this.items.length - this.range.end) * size;
    const lines = ["uniform-grid", "flow", "activity-feed"].includes(this.layout);
    let extent = 0;
    if (lines && this.items.length) {
      const metrics = this.lineMetrics();
      const count = Math.ceil(this.items.length / metrics.perLine);
      const mainSize = metrics.horizontal ? metrics.height : metrics.width;
      extent = count * mainSize + Math.max(0, count - 1) * metrics.lineGap;
    }
    return html`<div
      class="items"
      role="list"
      style=${lines ? `${metricsAxis(this.layout, this.orientation)}:${extent}px` : ""}
    >
      ${
        lines
          ? ""
          : html`<div
              class="spacer"
              style="${horizontal ? "width" : "height"}:${before}px"
              aria-hidden="true"
            ></div>`
      }
      <slot></slot>
      ${this.items.slice(this.range.start, this.range.end).map((data, offset) => {
        const index = this.range.start + offset;
        const box = lines ? this.rect(index) : null;
        return html`<div
          class="repeater-item"
          role="listitem"
          data-index=${index}
          style=${
            box ? `left:${box.x}px;top:${box.y}px;width:${box.width}px;height:${box.height}px` : ""
          }
        >
          ${typeof this.itemTemplate === "function" ? this.itemTemplate(data, index) : String(data)}
        </div>`;
      })}
      ${
        lines
          ? ""
          : html`<div
              class="spacer"
              style="${horizontal ? "width" : "height"}:${after}px"
              aria-hidden="true"
            ></div>`
      }
    </div>`;
  }
}

function metricsAxis(layout: string, orientation: string) {
  return layout === "flow" && orientation === "Vertical" ? "width" : "height";
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-items-repeater": WinUIItemsRepeater;
  }
}
