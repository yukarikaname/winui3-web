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

  private apply(index: number, modifiers: { shift?: boolean; toggle?: boolean } = {}) {
    if (this.selectionMode === "none") return;
    if (this.selectionMode === "single") {
      this.chosen = new Set([index]);
      this.anchor = index;
    } else if (this.selectionMode === "multiple") {
      if (this.chosen.has(index)) this.chosen.delete(index);
      else this.chosen.add(index);
    } else if (modifiers.shift && this.anchor >= 0) {
      const start = Math.min(this.anchor, index);
      const end = Math.max(this.anchor, index);
      this.chosen = new Set();
      for (let position = start; position <= end; position += 1) this.chosen.add(position);
    } else if (modifiers.toggle) {
      if (this.chosen.has(index)) this.chosen.delete(index);
      else this.chosen.add(index);
      this.anchor = index;
    } else {
      this.chosen = new Set([index]);
      this.anchor = index;
    }
    this.selected = index;
    this.syncSelection();
    const detail = this.selectionMode === "single" ? index : [...this.chosen];
    this.dispatchEvent(
      new CustomEvent("selection-change", { detail, bubbles: true, composed: true }),
    );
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
      event.preventDefault();
      this.chosen = new Set(this.items.map((_, position) => position));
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
    if (this.selectionMode === "single" || this.selectionMode === "extended") {
      this.apply(next, { shift: event.shiftKey });
    } else {
      this.syncSelection();
    }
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
