import { css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { onChildrenChange } from "../internal/children.js";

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
        display: block;
      }
      .items {
        display: flex;
        flex-direction: column;
      }
    `,
  ];

  @property({ type: Number }) selected = -1;
  @property({ attribute: "selection-mode", reflect: true }) selectionMode: SelectionMode = "single";
  @state() private items: HTMLElement[] = [];
  private chosen = new Set<number>();
  private anchor = -1;

  protected override render() {
    return html`<div class="items" role="listbox"><slot></slot></div>`;
  }

  protected override firstUpdated() {
    this.readItems();
    onChildrenChange(this, () => this.readItems());
    this.addEventListener("click", this.onClick);
    this.addEventListener("keydown", this.onKeyDown);
  }

  private readItems() {
    this.items = [...this.querySelectorAll("winui-list-view-item")];
    if (this.selected >= this.items.length) this.selected = this.items.length - 1;
    if (this.selectionMode === "single" && this.selected >= 0) {
      this.chosen = new Set([this.selected]);
      this.anchor = this.selected;
    }
    this.syncSelection();
  }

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
