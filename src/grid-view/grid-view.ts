import { css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { onChildrenChange } from "../internal/children.js";

type SelectionMode = "none" | "single" | "multiple" | "extended";

const MODES: Record<string, SelectionMode> = {
  "0": "none",
  "1": "single",
  "2": "multiple",
  "3": "extended",
  none: "none",
  single: "single",
  multiple: "multiple",
  extended: "extended",
};

/**
 * `winui-grid-view`: the wrapping grid a GridView lays its items out in.
 *
 * GridView uses the same item presenter as ListView, with `GridViewItem`'s own margin
 * (`GridViewItemMargin` 0,0,4,4 in the default style; the gallery overrides it per page), so this
 * element only supplies the wrap layout and reuses `winui-list-view-item` for the rows.
 *
 * GridView's keyboard model comes from ListViewBase.cpp: arrows move by one cell, Space toggles
 * in Multiple, Shift extends in Extended, Enter raises the item click.
 */
@customElement("winui-grid-view")
export class WinUIGridView extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
      }
      .items {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      ::slotted(winui-list-view-item) {
        width: 300px;
      }
      :host([selection-mode="multiple"]) ::slotted(winui-list-view-item),
      :host([selection-mode="extended"]) ::slotted(winui-list-view-item) {
        cursor: pointer;
      }
    `,
  ];

  @property({ attribute: "flow-direction", reflect: true }) flowDirection = "left-to-right";
  @property({ attribute: "group-style", reflect: true }) groupStyle = "";
  @property({ attribute: "is-horizontal-scroll-chaining-enabled", type: Boolean, reflect: true })
  isHorizontalScrollChainingEnabled = true;
  @property({ attribute: "is-item-click-enabled", type: Boolean, reflect: true })
  isItemClickEnabled = false;
  @property({ attribute: "item-container-style", reflect: true }) itemContainerStyle = "";
  @property({ attribute: "item-template", reflect: true }) itemTemplate = "";
  @property({ attribute: "items-panel", reflect: true }) itemsPanel = "";
  @property({ attribute: "selection-mode", reflect: true }) selectionMode = "none";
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

  private mode(): SelectionMode {
    return MODES[String(this.selectionMode).toLowerCase()] ?? "none";
  }

  private readItems() {
    this.items = [...this.querySelectorAll("winui-list-view-item")];
    if (this.anchor >= this.items.length) this.anchor = -1;
    this.syncSelection();
  }

  private syncSelection() {
    const mode = this.mode();
    const multiple = mode === "multiple" || mode === "extended";
    this.setAttribute("aria-multiselectable", String(multiple));
    const focus = this.items.findIndex((item) => item === document.activeElement);
    this.items.forEach((item, index) => {
      const selected = this.chosen.has(index);
      item.setAttribute("role", "option");
      item.setAttribute("aria-selected", String(selected));
      item.toggleAttribute("selected", selected);
      item.tabIndex = index === (focus >= 0 ? focus : 0) ? 0 : -1;
    });
  }

  private apply(index: number, modifiers: { shift?: boolean; toggle?: boolean } = {}) {
    const mode = this.mode();
    if (mode === "none") return;
    if (mode === "single") {
      this.chosen = new Set([index]);
      this.anchor = index;
    } else if (mode === "multiple") {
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
    this.syncSelection();
    this.dispatchEvent(
      new CustomEvent("selection-change", {
        detail: mode === "single" ? index : [...this.chosen],
        bubbles: true,
        composed: true,
      }),
    );
  }

  private columns() {
    if (!this.items.length) return 1;
    const top = this.items[0].offsetTop;
    const count = this.items.findIndex((item) => item.offsetTop !== top);
    return count > 0 ? count : this.items.length;
  }

  private onClick = (event: MouseEvent) => {
    const item = (event.target as HTMLElement).closest("winui-list-view-item");
    if (!item) return;
    const index = this.items.indexOf(item);
    if (index < 0) return;
    this.apply(index, { shift: event.shiftKey, toggle: event.ctrlKey || event.metaKey });
    if (this.isItemClickEnabled) {
      this.dispatchEvent(
        new CustomEvent("item-click", { detail: { item }, bubbles: true, composed: true }),
      );
    }
  };

  private onKeyDown = (event: KeyboardEvent) => {
    if (!this.items.length) return;
    const current = this.items.findIndex((item) => item === document.activeElement);
    const index = current >= 0 ? current : 0;
    let next = index;
    if (event.key === "ArrowRight") next = Math.min(this.items.length - 1, index + 1);
    else if (event.key === "ArrowLeft") next = Math.max(0, index - 1);
    else if (event.key === "ArrowDown")
      next = Math.min(this.items.length - 1, index + this.columns());
    else if (event.key === "ArrowUp") next = Math.max(0, index - this.columns());
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = this.items.length - 1;
    else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      if (event.key === " ") this.apply(index, { toggle: true });
      else {
        this.apply(index);
        if (this.isItemClickEnabled) {
          this.dispatchEvent(
            new CustomEvent("item-click", {
              detail: { item: this.items[index] },
              bubbles: true,
              composed: true,
            }),
          );
        }
      }
      return;
    } else if (event.key.toLowerCase() === "a" && (event.ctrlKey || event.metaKey)) {
      const mode = this.mode();
      if (mode !== "multiple" && mode !== "extended") return;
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
    if (this.mode() === "single" || this.mode() === "extended") {
      this.apply(next, { shift: event.shiftKey });
    } else {
      this.syncSelection();
    }
  };

  protected override updated() {
    const rtl = /^(right|right-to-left|1)$/.test(this.flowDirection.toLowerCase());
    this.style.direction = rtl ? "rtl" : "ltr";
    this.syncSelection();
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-grid-view": WinUIGridView;
  }
}
