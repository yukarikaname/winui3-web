import { css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { onChildrenChange } from "../internal/children.js";
import { animate } from "../motion/motion.js";

type SelectionMode = "none" | "single" | "multiple" | "extended";

/**
 * `winui-list-view`: a vertical list whose items can be selected.
 *
 * ListViewItem_themeresources.xaml: an item is `ListViewItemMinHeight` 40 tall with Padding
 * 16,0,12,0 inside a 4px corner (`ListViewItemCornerRadius`); pointer over and selected both use
 * `SubtleFillColorSecondary`, selected over tertiary, and a selected item keeps the 3px accent
 * `ListViewItemSelectionIndicatorBrush` bar with a 1.5 radius at its leading edge.
 *
 * ListViewBase.cpp owns the selection and keyboard model: the selection modes are None, Single,
 * Multiple and Extended, arrow keys move the focus, Space toggles in Multiple, Shift extends in
 * Extended and Ctrl+A selects all in both.
 */
@customElement("winui-list-view")
export class WinUIListView extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: flex;
        flex-direction: column;
        min-height: 0;
      }
      .items {
        display: flex;
        flex: 1;
        flex-direction: column;
        min-height: 0;
        overflow-y: auto;
        overscroll-behavior: contain;
      }
      /* WinUI's scroll viewer keeps items and the header at their natural heights and
         scrolls the overflow; a flex column instead shrinks its children first, and a
         header text block (overflow hidden, so a zero minimum) collapsed to nothing --
         the ParallaxView list lost its "Scroll the list" header entirely. Slotted
         children keep their height; the container scrolls. */
      .items ::slotted(*) {
        flex-shrink: 0;
      }
      /* The bottom-aligned panel grows a spacer while the content is short; once the list
         overflows the spacer collapses to zero and scrolling still starts at the top. */
      :host([panel-alignment="end"]) .items::before {
        content: "";
        flex: 1 0 auto;
      }
      :host([items-panel="horizontal" i]) .items {
        flex-direction: row;
        overflow-x: auto;
      }
      /* The ItemsPanel example's WrapGrid flows items into rows that wrap, unlike the
         single scrolling row above (TemplatesPage.xaml:130-133). */
      :host([items-panel="wrap" i]) .items {
        flex-direction: row;
        flex-wrap: wrap;
      }
      .group-header {
        font-weight: 600;
      }
      /* ItemsStackPanel.AreStickyGroupHeadersEnabled keeps the active group at the scroll top. */
      :host([sticky-groups]) ::slotted(.group-header) {
        position: sticky;
        top: 0;
        z-index: 1;
        /* The Gallery's ControlExample card uses SolidBackgroundFillColorBaseBrush. */
        background: var(--winui-solid-base);
      }
      ::slotted([data-scrolling-placeholder="true"]) {
        visibility: hidden;
      }
    `,
  ];

  @property({ type: Number }) selected = -1;
  @property({ attribute: "selection-mode", reflect: true }) selectionMode: SelectionMode = "single";
  @property({ type: Boolean, attribute: "allow-drop" }) allowDrop = false;
  @property({ type: Boolean, attribute: "can-drag" }) canDrag = false;
  @property({ type: Boolean, attribute: "can-drag-items" }) canDragItems = false;
  @property({ type: Boolean, attribute: "can-reorder-items" }) canReorderItems = false;
  @property({ attribute: false }) groupStyle: {
    headerTemplate?: (group: string) => unknown;
  } | null = null;
  @property({ type: Boolean, attribute: "is-item-click-enabled" }) isItemClickEnabled = false;
  @property({ attribute: false }) itemContainerStyle: Partial<CSSStyleDeclaration> = {};
  @property({
    attribute: "item-container-transitions",
    converter: { fromAttribute: (value) => (value ? value.split(/[\s,]+/).filter(Boolean) : []) },
  })
  itemContainerTransitions: string[] = [];
  @property({ attribute: "item-template" }) itemTemplate: string | ((data: unknown) => unknown) =
    "";
  @property({ attribute: "items-panel", reflect: true }) itemsPanel = "vertical";
  @property({ type: Boolean, attribute: "shows-scrolling-placeholders" })
  showsScrollingPlaceholders = false;
  private dragged: HTMLElement | null = null;
  private templates = new WeakMap<HTMLElement, (data: unknown) => unknown>();
  private placeholders?: IntersectionObserver;
  private grouping = false;
  @state() private items: HTMLElement[] = [];
  private chosen = new Set<number>();
  private anchor = -1;

  /* ListViewPage.xaml's inverted example aligns its ItemsStackPanel to the bottom
     (VerticalAlignment="Bottom"); "end" pushes the items down while the list is short. */
  @property({ attribute: "panel-alignment", reflect: true }) panelAlignment = "start";

  protected override render() {
    return html`<div class="items" role="listbox"><slot></slot></div>`;
  }

  protected override firstUpdated() {
    this.readItems();
    onChildrenChange(this, () => {
      if (this.grouping) return;
      const next = [...this.querySelectorAll("winui-list-view-item")];
      const unchanged =
        next.length === this.items.length &&
        next.every((item, index) => item === this.items[index]);
      if (!unchanged) this.readItems();
    });
    this.addEventListener("click", this.onClick);
    this.addEventListener("keydown", this.onKeyDown);
    this.addEventListener("dragstart", this.onDragStart);
    this.addEventListener("dragover", this.onDragOver);
    this.addEventListener("drop", this.onDrop);
    this.addEventListener("dragend", this.onDragEnd);
  }

  override disconnectedCallback() {
    this.placeholders?.disconnect();
    super.disconnectedCallback();
  }

  private readItems() {
    const previous = this.items;
    this.items = [...this.querySelectorAll("winui-list-view-item")];
    this.animateAdditions(previous);
    this.syncGroups();
    for (const item of this.items) {
      item.draggable = this.canDrag || this.canDragItems;
      Object.assign(item.style, this.itemContainerStyle);
      this.applyTemplate(item);
    }
    if (this.showsScrollingPlaceholders) this.observePlaceholders();
    else this.placeholders?.disconnect();
    if (this.selected >= this.items.length) this.selected = this.items.length - 1;
    if (this.selectionMode === "single" && this.selected >= 0) {
      this.chosen = new Set([this.selected]);
      this.anchor = this.selected;
    }
    this.syncSelection();
  }

  private animateAdditions(previous: HTMLElement[]) {
    if (!this.itemContainerTransitions.length) return;
    for (const item of this.items.filter((entry) => !previous.includes(entry))) {
      animate(
        item,
        [{ opacity: 0 }, { opacity: 1 }],
        { duration: 300, easing: "standard" },
        "container",
      );
    }
  }

  private applyTemplate(item: HTMLElement) {
    if (typeof this.itemTemplate !== "function") return;
    const template = this.itemTemplate;
    if (this.templates.get(item) === template) return;
    const data = item.getAttribute("value") ?? item.textContent?.trim() ?? "";
    const content = template(data);
    item.textContent = "";
    this.templates.set(item, template);
    if (content instanceof Node) item.append(content);
    else item.textContent = String(content ?? "");
  }

  private syncGroups() {
    this.grouping = true;
    this.querySelectorAll(":scope > .group-header").forEach((header) => header.remove());
    if (this.groupStyle) {
      let previous = "";
      for (const item of this.items) {
        const group = item.getAttribute("group") ?? "";
        if (group !== previous) {
          const header = document.createElement("div");
          header.className = "group-header";
          const content = this.groupStyle.headerTemplate?.(group) ?? group;
          if (content instanceof Node) header.append(content);
          else header.textContent = String(content);
          item.before(header);
        }
        previous = group;
      }
    }
    this.grouping = false;
  }

  private observePlaceholders() {
    this.placeholders?.disconnect();
    this.placeholders = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        (entry.target as HTMLElement).dataset.scrollingPlaceholder = String(!entry.isIntersecting);
      }
    });
    for (const item of this.items) this.placeholders.observe(item);
  }

  private onDragStart = (event: DragEvent) => {
    const item = (event.target as HTMLElement).closest("winui-list-view-item") as HTMLElement;
    if ((!this.canDrag && !this.canDragItems) || !item) {
      event.preventDefault();
      return;
    }
    this.dragged = item;
    this.dispatchEvent(
      new CustomEvent("drag-items-starting", {
        detail: { items: [item] },
        bubbles: true,
        composed: true,
      }),
    );
  };

  private onDragOver = (event: DragEvent) => {
    const target = (event.target as HTMLElement).closest("winui-list-view-item") as HTMLElement;
    if (
      !this.allowDrop ||
      !this.canReorderItems ||
      !this.dragged ||
      !target ||
      target === this.dragged
    )
      return;
    event.preventDefault();
  };

  private onDrop = (event: DragEvent) => {
    const target = (event.target as HTMLElement).closest("winui-list-view-item") as HTMLElement;
    const dragged = this.dragged;
    if (!this.allowDrop || !this.canReorderItems || !dragged || !target || target === dragged)
      return;
    event.preventDefault();
    const selectedItems = this.items.filter((_, index) => this.chosen.has(index));
    const anchorItem = this.items[this.anchor];
    const before = dragged.getBoundingClientRect();
    target.before(dragged);
    const after = dragged.getBoundingClientRect();
    if (this.itemContainerTransitions.includes("AddDeleteThemeTransition")) {
      animate(
        dragged,
        [
          { transform: `translate(${before.x - after.x}px, ${before.y - after.y}px)` },
          { transform: "translate(0, 0)" },
        ],
        { duration: 300, easing: "standard" },
        "container",
      );
    }
    this.items = [...this.querySelectorAll("winui-list-view-item")];
    this.chosen = new Set(selectedItems.map((item) => this.items.indexOf(item)));
    this.anchor = this.items.indexOf(anchorItem);
    this.selected = this.items.indexOf(dragged);
    this.dragged = null;
    this.syncSelection();
    this.dispatchEvent(
      new CustomEvent("drag-items-completed", {
        detail: { items: [dragged] },
        bubbles: true,
        composed: true,
      }),
    );
  };

  /* dragend fires on the source list after every drag -- dropped here, moved to another
     list, or cancelled -- so the drag state cannot go stale and hijack a later drop. */
  private onDragEnd = () => {
    this.dragged = null;
  };

  private syncSelection() {
    const multiple = this.selectionMode === "multiple" || this.selectionMode === "extended";
    this.setAttribute("aria-multiselectable", String(multiple));
    this.setAttribute("role", "listbox");
    const focus = this.focusedIndex();
    this.items.forEach((item, index) => {
      const selected = this.chosen.has(index);
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", String(selected));
      item.toggleAttribute("selected", selected);
      item.tabIndex = index === (focus >= 0 ? focus : Math.max(0, this.selected)) ? 0 : -1;
    });
  }

  private focusedIndex() {
    return this.items.findIndex((item) => item === document.activeElement);
  }

  /** Flips one row, the way `MakeToggleSelection` does. */
  private toggle(index: number) {
    if (this.chosen.has(index)) this.chosen.delete(index);
    else this.chosen.add(index);
  }

  /**
   * ListView.ScrollIntoView brings the item at the index into view. Leading aligns it to
   * the start edge; Default centres it -- the sample's two alignments (ListViewPage.xaml.cs:
   * 382-396). Named apart from the native Element.scrollIntoView it delegates to.
   */
  scrollItemIntoView(index: number, alignment: "default" | "leading" = "default") {
    const item = this.items[index];
    if (!item) return;
    item.scrollIntoView({ block: alignment === "leading" ? "start" : "center" });
  }

  /**
   * Selects the rows between the anchor and `index`, dropping the rest when `clear` is set.
   * In Multiple mode `MakeRangeSelection` deselects the range while the anchor is unselected.
   */
  private range(index: number, clear: boolean) {
    if (this.anchor < 0) this.anchor = index;
    const first = Math.min(this.anchor, index);
    const last = Math.max(this.anchor, index);
    const chosen = clear ? new Set<number>() : new Set(this.chosen);
    const remove = this.selectionMode === "multiple" && !this.chosen.has(this.anchor);
    for (let position = first; position <= last; position += 1) {
      if (remove) chosen.delete(position);
      else chosen.add(position);
    }
    this.chosen = chosen;
  }

  private commit(index: number) {
    this.selected = this.selectionMode === "single" && !this.chosen.has(index) ? -1 : index;
    this.syncSelection();
    const detail = this.selectionMode === "single" ? this.selected : [...this.chosen];
    this.dispatchEvent(
      new CustomEvent("selection-change", { detail, bubbles: true, composed: true }),
    );
  }

  private apply(index: number, modifiers: { shift?: boolean; toggle?: boolean } = {}) {
    const mode = this.selectionMode;
    if (mode === "none") return;
    if (mode === "single") {
      // Ctrl+click is the secondary gesture: it toggles instead of selecting, and the
      // mode still allows one row, so toggling a row off leaves the selection empty.
      const selected = this.chosen.has(index);
      this.chosen = modifiers.toggle && selected ? new Set() : new Set([index]);
      this.anchor = index;
    } else if (mode === "multiple") {
      if (modifiers.shift) {
        // Shift extends from the anchor without clearing, ListViewBase_Partial_Interaction.cpp:404.
        this.range(index, false);
      } else {
        this.toggle(index);
        this.anchor = index;
      }
    } else if (modifiers.shift) {
      this.range(index, !modifiers.toggle);
    } else if (modifiers.toggle) {
      this.toggle(index);
      this.anchor = index;
    } else {
      this.chosen = new Set([index]);
      this.anchor = index;
    }
    this.commit(index);
  }

  /**
   * Selection rules for the navigation keys, ListViewBase_Partial_Interaction.cpp:1256:
   * Shift extends a range in Extended and Multiple, Ctrl only moves the focus, and a plain
   * arrow in Multiple re-anchors without touching the selection.
   */
  private navigate(index: number, event: KeyboardEvent) {
    const mode = this.selectionMode;
    const control = event.ctrlKey || event.metaKey;
    if (mode === "extended" && event.shiftKey) {
      this.range(index, !control);
      this.commit(index);
    } else if (mode === "multiple") {
      if (event.shiftKey) {
        this.range(index, false);
        this.commit(index);
      } else {
        this.anchor = index;
        this.selected = index;
        this.syncSelection();
      }
    } else if (control || mode === "none") {
      this.syncSelection();
    } else {
      this.apply(index);
    }
  }

  private onClick = (event: MouseEvent) => {
    const item = (event.target as HTMLElement).closest("winui-list-view-item");
    if (!item) return;
    const index = this.items.indexOf(item);
    if (index < 0) return;
    this.apply(index, {
      shift: event.shiftKey,
      toggle: event.ctrlKey || event.metaKey,
    });
    if (this.isItemClickEnabled) {
      this.dispatchEvent(
        new CustomEvent("item-click", { detail: { index, item }, bubbles: true, composed: true }),
      );
    }
  };

  private onKeyDown = (event: KeyboardEvent) => {
    if (!this.items.length) return;
    const current = this.focusedIndex();
    const index = current >= 0 ? current : Math.max(0, this.selected);
    let next = index;
    if (event.key === "ArrowDown") next = Math.min(this.items.length - 1, index + 1);
    else if (event.key === "ArrowUp") next = Math.max(0, index - 1);
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = this.items.length - 1;
    else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      if (event.key === " ") this.apply(index, { toggle: true });
      else {
        this.apply(index);
        this.dispatchEvent(
          new CustomEvent("item-invoke", { detail: index, bubbles: true, composed: true }),
        );
      }
      return;
    } else if (event.key.toLowerCase() === "a" && (event.ctrlKey || event.metaKey)) {
      if (this.selectionMode !== "multiple" && this.selectionMode !== "extended") return;
      if (event.shiftKey || event.altKey) return;
      event.preventDefault();
      // Ctrl+A selects all, and clears the selection when every row is already selected.
      const all = this.chosen.size === this.items.length;
      this.chosen = all ? new Set() : new Set(this.items.map((_, position) => position));
      if (all) this.selected = -1;
      this.syncSelection();
      this.dispatchEvent(
        new CustomEvent("selection-change", {
          detail: [...this.chosen],
          bubbles: true,
          composed: true,
        }),
      );
      return;
    } else {
      return;
    }
    event.preventDefault();
    this.items[next].focus();
    this.navigate(next, event);
  };
}

/** One row: `selected` mirrors the list's state and it reports `item-select`. */
@customElement("winui-list-view-item")
export class WinUIListViewItem extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        position: relative;
        display: block;
        min-height: 40px;
        padding: 0 12px 0 16px;
        border-radius: 4px;
        background: transparent;
        box-sizing: border-box;
        cursor: default;
        transition: background var(--winui-duration-faster) var(--winui-ease-standard);
      }
      /* The page's filter hides the rows it does not keep, the way Remove_NonMatching takes
         them out of the list. */
      :host([hidden]) {
        display: none;
      }
      :host(:hover) {
        background: var(--winui-subtle-fill-secondary);
      }
      :host([selected]) {
        background: var(--winui-subtle-fill-secondary);
      }
      :host([selected]:hover) {
        background: var(--winui-subtle-fill-tertiary);
      }
      :host([selected])::before {
        content: "";
        position: absolute;
        inset-inline-start: 0;
        top: 50%;
        width: 3px;
        height: 16px;
        margin-top: -8px;
        border-radius: 1.5px;
        background: var(--winui-accent);
      }
    `,
  ];

  protected override render() {
    return html`<slot></slot>`;
  }

  protected override firstUpdated() {
    this.addEventListener("click", () => {
      this.dispatchEvent(new CustomEvent("item-select", { bubbles: true, composed: true }));
    });
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-list-view": WinUIListView;
    "winui-list-view-item": WinUIListViewItem;
  }
}
