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
 * `PivotHeaderItemSelectedPipeFill` (the accent) along the bottom, inset by 2. The pipe is a
 * child of the padded header grid, so it is also inset by the 12px side margins; its
 * `PivotHeaderItemSelectedPipeCornerRadius` is 1.5.
 *
 * Pivot_Partial.cpp: the header moves on Left/Right (wrapping, `ShouldWrap`) and on Home/End
 * (no wrap), so the headers keep a roving tab stop here.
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
        font-weight: 350;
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
        inset-inline-start: 12px;
        inset-inline-end: 12px;
        bottom: 2px;
        height: 3px;
        border-radius: 1.5px;
        background: var(--winui-accent);
        opacity: 0;
      }
      .header[aria-selected="true"]::after {
        opacity: 1;
      }
    `,
  ];

  @property({ type: Number }) selected = 0;
  @state() private entries: PivotEntry[] = [];

  protected override render() {
    return html`
      <div class="headers" part="headers" role="tablist" @keydown=${this.onKeyDown}>
        ${this.entries.map(
          (entry, index) => html`
            <button
              class="header"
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

  /* Pivot_Partial.cpp:2902 moves the header on Left/Right with wrap, Home/End without. */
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
    this.renderRoot.querySelectorAll<HTMLElement>(".header")[next]?.focus();
  };
}

/** One pivot page; its content is the slot. */
@customElement("winui-pivot-item")
export class WinUIPivotItem extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        /* PivotItem.Margin = PivotItemMargin 12,0,12,0. */
        margin: 0 12px;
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
