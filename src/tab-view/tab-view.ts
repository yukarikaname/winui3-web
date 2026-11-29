import { css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { onChildrenChange } from "../internal/children.js";

interface TabEntry {
  heading: string;
  element: HTMLElement;
}

/**
 * `winui-tab-view`: a strip of tabs over a content area.
 *
 * TabView_themeresources.xaml: an item is at least `TabViewItemMinHeight` 32 tall and between
 * `TabViewItemMinWidth` 100 and `TabViewItemMaxWidth` 240 wide, with
 * `TabViewItemHeaderPaddingWithoutCloseButton` 8,3,8,3 around its label. The close button is
 * not ported: a page that needs one drops a button into the item's header slot.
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
        align-items: stretch;
        gap: 2px;
        border-bottom: 1px solid var(--winui-card-stroke);
      }
      .tab {
        display: flex;
        align-items: center;
        min-width: 100px;
        max-width: 240px;
        min-height: 32px;
        padding: 3px 8px;
        border: 1px solid transparent;
        border-bottom: 0;
        border-radius: 4px 4px 0 0;
        background: transparent;
        color: var(--winui-text-secondary);
        font: inherit;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        cursor: default;
        transition:
          background var(--winui-duration-faster) var(--winui-ease-standard),
          border-color var(--winui-duration-faster) var(--winui-ease-standard),
          color var(--winui-duration-faster) var(--winui-ease-standard);
      }
      .tab:not([aria-selected="true"]):hover {
        background: var(--winui-subtle-fill-secondary);
      }
      .tab[aria-selected="true"] {
        background: var(--winui-card-fill);
        border-color: var(--winui-card-stroke);
        color: var(--winui-text-primary);
      }
      .content {
        padding: 8px 0;
      }
    `,
  ];

  @property({ type: Number }) selected = 0;
  @state() private entries: TabEntry[] = [];

  protected override render() {
    return html`
      <div class="strip" part="strip" role="tablist" @keydown=${this.onKeyDown}>
        ${this.entries.map(
          (entry, index) => html`
            <button
              class="tab"
              role="tab"
              aria-selected=${String(index === this.selected)}
              tabindex=${index === this.selected ? "0" : "-1"}
              @click=${() => this.select(index)}
            >
              ${entry.heading}
            </button>
          `,
        )}
      </div>
      <div class="content" part="content"><slot></slot></div>
    `;
  }

  protected override firstUpdated() {
    this.readItems();
    onChildrenChange(this, () => this.readItems());
  }

  private readItems() {
    this.entries = [...this.querySelectorAll("winui-tab-view-item")].map((item) => ({
      heading: item.getAttribute("heading") ?? "",
      element: item as HTMLElement,
    }));
    this.entries.forEach((entry, index) => {
      entry.element.hidden = index !== this.selected;
    });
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
  };

  private select(index: number) {
    this.selected = index;
    this.entries.forEach((entry, position) => {
      entry.element.hidden = position !== index;
    });
    this.dispatchEvent(
      new CustomEvent("selection-change", { detail: index, bubbles: true, composed: true }),
    );
  }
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
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-tab-view": WinUITabView;
    "winui-tab-view-item": WinUITabViewItem;
  }
}
