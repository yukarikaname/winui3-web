import { css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { onChildrenChange } from "../internal/children.js";

interface PivotEntry {
  heading: string;
  element: HTMLElement;
}

/**
 * `winui-pivot`: the tabbed pages control WinUI inherits from UWP.
 *
 * Pivot_themeresources.xaml: a 48px header row (the header item style sets Height 48), headers at
 * `PivotHeaderItemFontSize` 24 with `PivotItemMargin` 12,0,12,0, and a 3px
 * `PivotHeaderItemSelectedPipeFill` (the accent) along the bottom, inset by 2.
 */
@customElement("winui-pivot")
export class WinUIPivot extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
      }
      .headers {
        display: flex;
        align-items: stretch;
        height: 48px;
        overflow: hidden;
      }
      .header {
        position: relative;
        padding: 0 12px;
        border: 0;
        background: transparent;
        color: var(--winui-text-secondary);
        font-size: 24px;
        font-weight: 400;
        cursor: default;
        /* VisualTransition GeneratedDuration 0:0:0.33 between the selection states. */
        transition: color var(--winui-duration-medium) var(--winui-ease-standard);
        white-space: nowrap;
      }
      .header[aria-selected="true"] {
        color: var(--winui-text-primary);
      }
      .header::after {
        content: "";
        position: absolute;
        inset-inline-start: 0;
        inset-inline-end: 0;
        bottom: 2px;
        height: 3px;
        border-radius: 2px;
        background: var(--winui-accent);
        opacity: 0;
        transition: opacity var(--winui-duration-medium) var(--winui-ease-standard);
      }
      .header[aria-selected="true"]::after {
        opacity: 1;
      }
      .content {
        padding-top: 8px;
      }
    `,
  ];

  @property({ type: Number }) selected = 0;
  @state() private entries: PivotEntry[] = [];

  protected override render() {
    return html`
      <div class="headers" part="headers" role="tablist">
        ${this.entries.map(
          (entry, index) => html`
            <button
              class="header"
              role="tab"
              aria-selected=${String(index === this.selected)}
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
    this.entries = [...this.querySelectorAll("winui-pivot-item")].map((item) => ({
      heading: item.getAttribute("heading") ?? "",
      element: item as HTMLElement,
    }));
    this.entries.forEach((entry, index) => {
      entry.element.hidden = index !== this.selected;
    });
  }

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

/** One pivot page; its content is the slot. */
@customElement("winui-pivot-item")
export class WinUIPivotItem extends WinUIElement {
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
    "winui-pivot": WinUIPivot;
    "winui-pivot-item": WinUIPivotItem;
  }
}
