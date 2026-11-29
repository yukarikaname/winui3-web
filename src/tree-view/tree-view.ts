import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";
import { expand } from "../motion/motion.js";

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

  protected override render() {
    return html`<div role="tree"><slot></slot></div>`;
  }

  protected override firstUpdated() {
    this.addEventListener("item-select", this.onItemSelect as EventListener);
    this.addEventListener("keydown", this.onKeyDown);
    this.addEventListener("click", this.onClick);
    this.sync();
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
      item.setAttribute("role", "treeitem");
      item.setAttribute("aria-level", String(this.depth(item) + 1));
      // TreeViewItem::UpdateIndentation: depth * 16, applied as padding so the row fill still
      // spans the tree's width.
      item.style.setProperty("--tree-indent", this.depth(item) * this.indent + "px");
      if (item.expandable) item.setAttribute("aria-expanded", String(item.expanded));
      else item.removeAttribute("aria-expanded");
      item.tabIndex = item === active ? 0 : -1;
    });
    this.setAttribute("aria-multiselectable", String(this.selectionMode === "multiple"));
  }

  private onItemSelect = (event: Event) => {
    const item = (event as CustomEvent).detail as WinUITreeViewItem;
    if (!item) return;
    if (this.selectionMode !== "multiple") {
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
          ${unsafeSVG(iconMarkup(this.expanded ? "chevron-down" : "chevron-right"))}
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
