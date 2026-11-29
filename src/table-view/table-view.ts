import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";

/**
 * `winui-table-view`: a header row over rows of cells.
 *
 * TableView_themeresources.xaml at the medium size: rows are at least `TableViewRowMinHeightMedium`
 * 32 tall, cells take `TableViewCellPaddingMedium` 12,6,12,6, and both the cells and the header
 * text are `TableViewCellFontSize` and `TableViewHeaderFontSize` 14.
 */
@customElement("winui-table-view")
export class WinUITableView extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        --table-columns: 1;
      }
      .header {
        display: grid;
        grid-template-columns: repeat(var(--table-columns), minmax(0, 1fr));
        border-bottom: 1px solid var(--winui-divider);
      }
      /* TableViewHeaderFontWeight is Normal; SemiBold is the opt-in
         StrongTableViewColumnHeaderStyle. */
      .header span {
        padding: 6px 12px;
        font-size: 14px;
        font-weight: 400;
        color: var(--winui-text-primary);
      }
      .rows {
        display: block;
      }
    `,
  ];

  /** Comma separated column headers. */
  @property() columns = "";

  protected override firstUpdated() {
    this.addEventListener("keydown", this.onKeyDown);
    this.addEventListener("click", this.onClick);
    this.syncRows();
  }

  private rows(): WinUITableViewRow[] {
    return [...this.querySelectorAll<WinUITableViewRow>("winui-table-view-row")];
  }

  private syncRows() {
    const rows = this.rows();
    const active =
      rows.find((row) => row.matches(":focus")) ?? rows.find((row) => row.selected) ?? rows[0];
    rows.forEach((row) => {
      row.setAttribute("role", "row");
      row.setAttribute("aria-selected", String(row.selected));
      row.tabIndex = row === active ? 0 : -1;
    });
  }

  private onClick = (event: MouseEvent) => {
    const row = (event.target as HTMLElement).closest(
      "winui-table-view-row",
    ) as WinUITableViewRow | null;
    if (!row) return;
    this.select(row);
  };

  private select(row: WinUITableViewRow) {
    for (const other of this.rows()) other.selected = other === row;
    this.syncRows();
    this.dispatchEvent(
      new CustomEvent("selection-change", { detail: row, bubbles: true, composed: true }),
    );
  }

  private onKeyDown = (event: KeyboardEvent) => {
    const rows = this.rows();
    if (!rows.length) return;
    const current =
      rows.find((row) => row.matches(":focus")) ?? rows.find((row) => row.selected) ?? rows[0];
    const index = rows.indexOf(current);
    let next: WinUITableViewRow | undefined;
    if (event.key === "ArrowDown") next = rows[Math.min(rows.length - 1, index + 1)];
    else if (event.key === "ArrowUp") next = rows[Math.max(0, index - 1)];
    else if (event.key === "Home") next = rows[0];
    else if (event.key === "End") next = rows[rows.length - 1];
    else if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      this.select(current);
      return;
    } else {
      return;
    }
    event.preventDefault();
    next?.focus();
    this.syncRows();
  };

  protected override updated() {
    // Rows are slotted children and only inherit custom properties from the host.
    const count = this.columns.split(",").filter((name) => name.trim().length > 0).length;
    this.style.setProperty("--table-columns", String(Math.max(1, count)));
  }

  protected override render() {
    const headers = this.columns
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean);
    return html`
      <div class="header" part="header" role="row">
        ${headers.map((name) => html`<span>${name}</span>`)}
      </div>
      <div class="rows" role="rowgroup"><slot></slot></div>
    `;
  }
}

/** One row: the slot holds the cells, which share the view's column count. */
@customElement("winui-table-view-row")
export class WinUITableViewRow extends WinUIElement {
  @property({ type: Boolean, reflect: true }) selected = false;

  static override styles = [
    resetStyles,
    css`
      :host {
        position: relative;
        display: grid;
        grid-template-columns: repeat(var(--table-columns, 1), minmax(0, 1fr));
        min-height: 32px;
        border-bottom: 1px solid var(--winui-divider);
        cursor: default;
      }
      /* The hover and selected fills inset by TableViewSelectionIndicatorMargin 3,2,3,2 and
         round to ControlCornerRadius 4; a selected row adds its 1px accent outline. */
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
        padding: 6px 12px;
        font-size: 14px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        box-sizing: border-box;
      }
    `,
  ];

  protected override render() {
    return html`<slot></slot>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-table-view": WinUITableView;
    "winui-table-view-row": WinUITableViewRow;
  }
}
