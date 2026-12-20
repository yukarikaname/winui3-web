import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";

/** One row: the slot holds the cells, which share the view's column template. */
@customElement("winui-table-view-row")
export class WinUITableViewRow extends WinUIElement {
  @property({ type: Boolean, reflect: true }) selected = false;
  /* Hierarchy: expandable rows carry a chevron, depth indents the first cell, and the view
     hides a row while any ancestor is collapsed. */
  @property({ type: Boolean, reflect: true }) expandable = false;
  @property({ type: Boolean, reflect: true }) expanded = false;
  @property({ type: Number }) depth = 0;

  static override styles = [
    resetStyles,
    css`
      :host {
        position: relative;
        display: grid;
        grid-template-columns: var(
          --table-template,
          repeat(var(--table-columns, 1), minmax(0, 1fr))
        );
        min-height: var(--table-row-height, 32px);
        border-bottom: var(--table-horizontal-line, 1px solid var(--winui-divider));
        background: var(--table-row-background, transparent);
        cursor: default;
      }
      :host([hidden]) {
        display: none;
      }
      /* Hierarchical rows indent their first cell by depth; the chevron sits in that room. */
      :host([data-id]) ::slotted(*:first-child) {
        padding-inline-start: calc(16px + var(--table-depth, 0) * 16px);
      }
      .chevron {
        position: absolute;
        inset-inline-start: calc(4px + var(--table-depth, 0) * 16px);
        top: 50%;
        transform: translateY(-50%);
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 12px;
        height: 12px;
        padding: 0;
        border: 0;
        background: transparent;
        color: var(--winui-text-primary);
        font-size: 8px;
        cursor: default;
      }
      :host(:nth-child(even)) {
        background: var(--table-alternate-row-background, var(--table-row-background, transparent));
      }
      :host(:hover)::before,
      :host([selected])::before {
        content: "";
        position: absolute;
        inset: 2px 3px;
        border: 0 solid transparent;
        border-radius: 4px;
        background: var(--winui-subtle-fill-secondary);
        pointer-events: none;
      }
      :host([selected])::before {
        border-width: 1px;
        border-color: var(--winui-accent);
      }
      :host([selected]:hover)::before {
        background: var(--winui-subtle-fill-tertiary);
      }
      ::slotted(*) {
        display: flex;
        align-items: center;
        padding: var(--table-cell-padding, 6px 12px);
        border-inline-end: var(--table-vertical-line, 0px);
        font-size: 14px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        box-sizing: border-box;
      }
      .cell-editor {
        width: 100%;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
      }
    `,
  ];

  protected override render() {
    return html`
      <slot></slot>
      ${
        this.expandable
          ? html`<button
              type="button"
              class="chevron icon flip"
              part="expand-collapse"
              aria-expanded=${String(this.expanded)}
              aria-label=${this.expanded ? "Collapse" : "Expand"}
              @click=${this.toggle}
            >
              ${unsafeSVG(iconMarkup(this.expanded ? "ChevronDown" : "ChevronRight"))}
            </button>`
          : null
      }
    `;
  }

  protected override updated() {
    this.style.setProperty("--table-depth", String(this.depth));
  }

  private toggle = (event: MouseEvent) => {
    // The chevron expands without selecting the row.
    event.stopPropagation();
    this.expanded = !this.expanded;
    this.dispatchEvent(new CustomEvent("expand-change", { bubbles: true, composed: true }));
  };
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-table-view-row": WinUITableViewRow;
  }
}
