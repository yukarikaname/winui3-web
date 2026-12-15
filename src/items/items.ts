import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { onChildrenChange } from "../internal/children.js";

/**
 * `winui-items-repeater`: a layout container with no chrome of its own.
 *
 * ItemsRepeater draws nothing; the `StackLayout` it normally carries is a column with
 * `Spacing` 0 by default, which is what `layout="stack"` and `spacing` reproduce. `wrap` and
 * `uniform-grid` map to the flex and grid layouts the control also accepts.
 */
@customElement("winui-items-repeater")
export class WinUIItemsRepeater extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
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
      :host([layout="uniform-grid"]) .items {
        display: grid;
        grid-template-columns: repeat(var(--repeater-columns, 3), minmax(0, 1fr));
      }
    `,
  ];

  @property({ reflect: true }) layout = "stack";
  @property({ type: Number }) spacing = 0;
  @property({ type: Number }) columns = 3;

  protected override render() {
    return html`<div class="items" role="list"><slot></slot></div>`;
  }

  protected override updated() {
    this.style.setProperty("--repeater-spacing", this.spacing + "px");
    this.style.setProperty("--repeater-columns", String(this.columns));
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
    `,
  ];

  @property({ type: Boolean, attribute: "is-item-invoked-enabled" }) isItemInvokedEnabled = false;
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
    if (changed.has("items") || changed.has("tabFocusNavigation") || changed.has("selectionMode")) {
      this.syncItems();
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

  private onClick = (event: MouseEvent) => {
    const item = (event.target as HTMLElement).closest(
      "winui-list-view-item",
    ) as HTMLElement | null;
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
    if (this.isItemInvokedEnabled && this.selectionMode.toLowerCase() !== "none") {
      this.dispatchEvent(
        new CustomEvent("item-invoked", { detail: item, bubbles: true, composed: true }),
      );
    }
  };

  private onDoubleClick = (event: MouseEvent) => {
    if (!this.isItemInvokedEnabled || this.selectionMode.toLowerCase() !== "none") return;
    const item = (event.target as HTMLElement).closest("winui-list-view-item");
    if (item)
      this.dispatchEvent(
        new CustomEvent("item-invoked", { detail: item, bubbles: true, composed: true }),
      );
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
