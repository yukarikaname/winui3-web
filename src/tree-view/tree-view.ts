import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";
import { expand } from "../motion/motion.js";
import { onChildrenChange } from "../internal/children.js";

/**
 * `winui-tree-view`: the item container.
 *
 * TreeView_themeresources.xaml sets `TreeViewItemMinHeight` 28; the chevrons are E76C collapsed
 * and E70D expanded in the item's own template, and the depth comes from the TreeView's
 * Indentation, which the item template does not publish, so it is the `indent` attribute here.
 *
 * TreeView.cpp owns keyboard navigation: Up/Down walk the visible nodes, Right expands or enters
 * a node, Left collapses or returns to the parent, Home/End jump to the ends, Space/Enter select.
 */
@customElement("winui-tree-view")
export class WinUITreeView extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
      }
    `,
  ];

  @property({ type: Number }) indent = 16;
  @property({ attribute: "selection-mode", reflect: true }) selectionMode = "single";
  @property({ type: Boolean, attribute: "allow-drop" }) allowDrop = false;
  @property({ type: Boolean, attribute: "can-drag-items" }) canDragItems = false;
  @property({ attribute: "item-template" }) itemTemplate: string | ((data: unknown) => unknown) =
    "";
  @property({ attribute: false }) itemTemplateSelector:
    ((data: unknown) => (data: unknown) => unknown) | null = null;
  private dragged: WinUITreeViewItem | null = null;
  private templates = new WeakMap<HTMLElement, (data: unknown) => unknown>();

  protected override render() {
    return html`<div role="tree"><slot></slot></div>`;
  }

  protected override async firstUpdated() {
    this.addEventListener("item-select", this.onItemSelect as EventListener);
    this.addEventListener("keydown", this.onKeyDown);
    this.addEventListener("click", this.onClick);
    await Promise.all(this.items().map((item) => item.updateComplete));
    this.addEventListener("dragstart", this.onDragStart);
    this.addEventListener("dragover", this.onDragOver);
    this.addEventListener("drop", this.onDrop);
    this.addEventListener("dragend", () => (this.dragged = null));
    this.sync();
    onChildrenChange(this, () => this.sync());
  }

  private items(): WinUITreeViewItem[] {
    return [...this.querySelectorAll<WinUITreeViewItem>("winui-tree-view-item")];
  }

  private visible(item: WinUITreeViewItem): boolean {
    let parent = item.parentElement?.closest<WinUITreeViewItem>("winui-tree-view-item");
    while (parent) {
      if (!parent.expanded) return false;
      parent = parent.parentElement?.closest<WinUITreeViewItem>("winui-tree-view-item");
    }
    return true;
  }

  private depth(item: WinUITreeViewItem): number {
    let depth = 0;
    let parent = item.parentElement?.closest<WinUITreeViewItem>("winui-tree-view-item");
    while (parent) {
      depth += 1;
      parent = parent.parentElement?.closest<WinUITreeViewItem>("winui-tree-view-item");
    }
    return depth;
  }

  private sync() {
    const all = this.items();
    const shown = all.filter((item) => this.visible(item));
    const active = shown.find((item) => item.matches(":focus")) ?? shown[0];
    all.forEach((item) => {
      const row = item.shadowRoot?.querySelector<HTMLElement>(".row");
      if (row) row.draggable = this.canDragItems;
      this.applyTemplate(item);
      item.setAttribute("role", "treeitem");
      item.setAttribute("aria-level", String(this.depth(item) + 1));
      // TreeViewItem::UpdateIndentation: depth * 16, applied as padding so the row fill still
      // spans the tree's width.
      item.style.setProperty("--tree-indent", this.depth(item) * this.indent + "px");
      if (item.expandable) item.setAttribute("aria-expanded", String(item.expanded));
      else item.removeAttribute("aria-expanded");
      item.tabIndex = item === active ? 0 : -1;
    });
    this.setAttribute(
      "aria-multiselectable",
      String(this.selectionMode.toLowerCase() === "multiple"),
    );
  }

  private applyTemplate(item: WinUITreeViewItem) {
    const template =
      this.itemTemplateSelector ??
      (typeof this.itemTemplate === "function" ? this.itemTemplate : null);
    if (!template) return;
    const label = item.shadowRoot?.querySelector<HTMLElement>(".label");
    if (!label || this.templates.get(label) === template) return;
    const data =
      (item as any).data ??
      item.getAttribute("value") ??
      [...item.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent)
        .join("")
        .trim();
    const content = this.itemTemplateSelector
      ? this.itemTemplateSelector(data)(data)
      : (template as (data: unknown) => unknown)(data);
    label.textContent = "";
    this.templates.set(label, template);
    if (content instanceof Node) label.append(content);
    else label.textContent = String(content ?? "");
  }

  private onDragStart = (event: DragEvent) => {
    const item = (event.target as HTMLElement).closest("winui-tree-view-item") as WinUITreeViewItem;
    if (!this.canDragItems || !item) {
      event.preventDefault();
      return;
    }
    const starting = new CustomEvent("drag-items-starting", {
      detail: { items: [item] },
      bubbles: true,
      composed: true,
      cancelable: true,
    });
    if (!this.dispatchEvent(starting)) {
      event.preventDefault();
      return;
    }
    this.dragged = item;
    event.dataTransfer?.setData("text/plain", item.getAttribute("value") ?? item.textContent ?? "");
    if (event.dataTransfer) event.dataTransfer.effectAllowed = "move";
  };

  private onDragOver = (event: DragEvent) => {
    const target = (event.target as HTMLElement).closest(
      "winui-tree-view-item",
    ) as WinUITreeViewItem;
    if (
      !this.allowDrop ||
      !this.dragged ||
      !target ||
      target === this.dragged ||
      this.dragged.contains(target)
    )
      return;
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
  };

  private onDrop = (event: DragEvent) => {
    const target = (event.target as HTMLElement).closest(
      "winui-tree-view-item",
    ) as WinUITreeViewItem;
    const dragged = this.dragged;
    if (!this.allowDrop || !dragged || !target || target === dragged || dragged.contains(target))
      return;
    event.preventDefault();
    dragged.remove();
    let newParent: WinUITreeViewItem | null = null;
    if (target.expandable) {
      target.setAttribute("expanded", "");
      target.expanded = true;
      dragged.setAttribute("slot", "children");
      target.append(dragged);
      newParent = target;
    } else {
      dragged.setAttribute("slot", target.getAttribute("slot") ?? "");
      target.parentElement?.insertBefore(dragged, target);
      newParent = target.parentElement?.closest("winui-tree-view-item") ?? null;
    }
    this.dragged = null;
    this.sync();
    this.dispatchEvent(
      new CustomEvent("drag-items-completed", {
        detail: { items: [dragged], newParentItem: newParent },
        bubbles: true,
        composed: true,
      }),
    );
  };

  private onItemSelect = (event: Event) => {
    const item = (event as CustomEvent).detail as WinUITreeViewItem;
    if (!item) return;
    if (this.selectionMode.toLowerCase() !== "multiple") {
      for (const other of this.items()) if (other !== item) other.selected = false;
    }
    item.selected = true;
    this.sync();
    this.dispatchEvent(
      new CustomEvent("selection-change", {
        detail: item,
        bubbles: true,
        composed: true,
      }),
    );
  };

  private onClick = (event: MouseEvent) => {
    const item = (event.target as HTMLElement).closest("winui-tree-view-item");
    if (!item) return;
    this.sync();
  };

  private onKeyDown = (event: KeyboardEvent) => {
    const all = this.items();
    const shown = all.filter((item) => this.visible(item));
    if (!shown.length) return;
    const current = shown.find((item) => item.matches(":focus")) ?? shown[0];
    const index = shown.indexOf(current);
    let next: WinUITreeViewItem | undefined;
    if (event.key === "ArrowDown") next = shown[Math.min(shown.length - 1, index + 1)];
    else if (event.key === "ArrowUp") next = shown[Math.max(0, index - 1)];
    else if (event.key === "Home") next = shown[0];
    else if (event.key === "End") next = shown[shown.length - 1];
    else if (event.key === "ArrowRight") {
      event.preventDefault();
      if (current.expandable && !current.expanded) current.expanded = true;
      else next = shown[index + 1];
      this.sync();
      this.sync();
      if (next) {
        next.tabIndex = 0;
        next.focus();
        this.sync();
      }
      return;
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      if (current.expanded) current.expanded = false;
      else
        next =
          current.parentElement?.closest<WinUITreeViewItem>("winui-tree-view-item") ?? undefined;
      this.sync();
      this.sync();
      next?.focus();
      return;
    } else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      current.dispatchEvent(
        new CustomEvent("item-select", { detail: current, bubbles: true, composed: true }),
      );
      return;
    } else {
      return;
    }
    event.preventDefault();
    this.sync();
    if (next) {
      next.tabIndex = 0;
      next.focus();
      this.sync();
    }
  };
}

/** One node: `expanded` shows the children slot and `selected` paints the row. */
@customElement("winui-tree-view-item")
export class WinUITreeViewItem extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        position: relative;
      }
      .row {
        display: flex;
        align-items: center;
        min-height: 28px;
        padding-inline: var(--tree-indent, 0px) 8px;
        border-radius: 4px;
        cursor: default;
      }
      .row:hover {
        background: var(--winui-subtle-fill-secondary);
      }
      :host([selected]) .row {
        background: var(--winui-subtle-fill-secondary);
      }
      :host([selected]) .row:hover {
        background: var(--winui-subtle-fill-tertiary);
      }
      /* TreeViewItemSelectionIndicator: 3x16 accent bar at the row's leading edge. */
      .indicator {
        position: absolute;
        inset-inline-start: 0;
        top: calc(50% - 8px);
        width: 3px;
        height: 16px;
        border-radius: 2px;
        background: var(--winui-accent);
        opacity: 0;
        pointer-events: none;
      }
      :host([selected]) .indicator {
        opacity: 1;
      }
      .chevron {
        display: inline-flex;
        justify-content: center;
        width: 28px;
        flex: none;
        font-size: 12px;
      }
      :host([expandable]) .chevron {
        width: 40px;
      }
      :host(:not([expandable])) .chevron {
        visibility: hidden;
      }
      .children {
        display: none;
      }
      :host([expanded]) .children {
        display: block;
      }
    `,
  ];

  @property({ type: Boolean, reflect: true }) expanded = false;
  @property({ type: Boolean, reflect: true }) expandable = false;
  @property({ type: Boolean, reflect: true }) selected = false;

  private initialized = false;

  /** TreeViewItem expands its repeater; animate the height like Expander rather than pop. */
  protected override updated(changed: Map<PropertyKey, unknown>) {
    if (!changed.has("expanded")) return;
    if (!this.initialized) {
      this.initialized = true;
      return;
    }
    if (!this.expandable) return;
    const children = this.renderRoot.querySelector<HTMLElement>(".children");
    if (children) expand(children, this.expanded);
  }

  protected override render() {
    return html`
      <span class="indicator" part="indicator" aria-hidden="true"></span>
      <div class="row" part="row" role="treeitem" tabindex="0" @click=${this.select}>
        <span class="chevron icon flip" aria-hidden="true" @click=${this.toggle}>
          ${unsafeSVG(iconMarkup(this.expanded ? "ChevronDown" : "ChevronRight"))}
        </span>
        <span class="label"><slot></slot></span>
      </div>
      <div class="children"><slot name="children"></slot></div>
    `;
  }

  private toggle(event: Event) {
    event.stopPropagation();
    if (!this.expandable) return;
    this.expanded = !this.expanded;
    this.dispatchEvent(new CustomEvent("item-expanded", { bubbles: true, composed: true }));
  }

  private select() {
    this.dispatchEvent(
      new CustomEvent("item-select", { detail: this, bubbles: true, composed: true }),
    );
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-tree-view": WinUITreeView;
    "winui-tree-view-item": WinUITreeViewItem;
  }
}
