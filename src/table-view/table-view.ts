import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { onChildrenChange } from "../internal/children.js";
import { showFlyout } from "../internal/flyout.js";

/** A header row over slotted TableViewRow elements. */
@customElement("winui-table-view")
export class WinUITableView extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        --table-columns: 1;
        --table-row-height: 32px;
        --table-cell-padding: 6px 12px;
        --table-horizontal-line: 1px solid var(--winui-divider);
        --table-vertical-line: 0px;
      }
      .header {
        display: grid;
        grid-template-columns: var(--table-template, repeat(var(--table-columns), minmax(0, 1fr)));
        border-bottom: var(--table-horizontal-line);
      }
      .header span {
        padding: var(--table-cell-padding);
        border-inline-end: var(--table-vertical-line);
        font-size: 14px;
        font-weight: 400;
        color: var(--winui-text-primary);
      }
      .header button {
        position: relative;
        padding: 0;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        text-align: start;
        cursor: default;
      }
      .resize {
        position: absolute;
        inset-block: 0;
        inset-inline-end: -4px;
        width: 8px;
        cursor: col-resize;
      }
      .empty:empty {
        display: none;
      }
    `,
  ];

  /** Comma separated column headers. */
  @property() columns = "";
  @property({
    type: Boolean,
    attribute: "can-user-resize-columns",
    converter: { fromAttribute: (value) => value !== null && value !== "false" },
  })
  canUserResizeColumns = true;
  @property({
    type: Boolean,
    attribute: "can-user-sort-columns",
    converter: { fromAttribute: (value) => value !== null && value !== "false" },
  })
  canUserSortColumns = true;
  @property({ attribute: false }) contextFlyout:
    (HTMLElement & { show?: (anchor: Element) => void }) | null = null;
  @property({ attribute: "grid-lines-visibility", reflect: true }) gridLinesVisibility = "All";
  @property({ attribute: "row-background" }) rowBackground = "";
  @property({ attribute: "alternating-row-background" }) alternatingRowBackground = "";
  @property({ attribute: "selection-mode" }) selectionMode = "Single";
  @property() density = "Standard";
  @property({ type: Boolean, attribute: "is-read-only" }) isReadOnly = false;
  @property({ attribute: false }) emptyTemplate: HTMLElement | null = null;

  private widths: number[] = [];
  private sortColumn = -1;
  private descending = false;
  private ownsFlyout = false;

  protected override firstUpdated() {
    this.addEventListener("keydown", this.onKeyDown);
    this.addEventListener("click", this.onClick);
    this.addEventListener("dblclick", this.onEdit);
    this.addEventListener("contextmenu", this.onContextMenu);
    this.syncRows();
    onChildrenChange(this, () => {
      this.syncRows();
      this.syncEmpty();
    });
    if (this.contextFlyout && !this.contextFlyout.isConnected) {
      document.body.append(this.contextFlyout);
      this.ownsFlyout = true;
    }
  }

  override disconnectedCallback() {
    if (this.ownsFlyout) this.contextFlyout?.remove();
    this.ownsFlyout = false;
    super.disconnectedCallback();
  }

  private rows(): WinUITableViewRow[] {
    return [...this.querySelectorAll<WinUITableViewRow>("winui-table-view-row")];
  }

  private syncRows() {
    const rows = this.rows();
    const active =
      rows.find((row) => row.matches(":focus")) ?? rows.find((row) => row.selected) ?? rows[0];
    rows.forEach((row, index) => {
      if (row.dataset.sourceIndex === undefined) row.dataset.sourceIndex = String(index);
      if (this.selectionMode.toLowerCase() === "none") row.selected = false;
      row.setAttribute("role", "row");
      row.setAttribute("aria-selected", String(row.selected));
      row.tabIndex = row === active ? 0 : -1;
    });
  }

  private syncEmpty() {
    const empty = this.renderRoot.querySelector<HTMLElement>(".empty");
    if (empty) empty.hidden = this.rows().length > 0 || !this.emptyTemplate;
  }

  private onClick = (event: MouseEvent) => {
    if ((event.target as HTMLElement).closest(".cell-editor")) return;
    const row = (event.target as HTMLElement).closest(
      "winui-table-view-row",
    ) as WinUITableViewRow | null;
    if (row) this.select(row);
  };

  private select(row: WinUITableViewRow) {
    if (this.selectionMode.toLowerCase() === "none") return;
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
    } else return;
    event.preventDefault();
    next?.focus();
    this.syncRows();
  };

  private sort(index: number) {
    if (!this.canUserSortColumns) return;
    if (this.sortColumn === index && this.descending) {
      // The third invocation returns to the source order.
      this.sortColumn = -1;
      this.descending = false;
      for (const row of this.rows().sort(
        (a, b) => Number(a.dataset.sourceIndex) - Number(b.dataset.sourceIndex),
      )) {
        this.append(row);
      }
    } else {
      this.descending = this.sortColumn === index;
      this.sortColumn = index;
      const rows = this.rows();
      rows.sort((a, b) => {
        const left = (a.children[index]?.textContent ?? "").trim();
        const right = (b.children[index]?.textContent ?? "").trim();
        const order = left.localeCompare(right, undefined, { numeric: true });
        return this.descending ? -order : order;
      });
      for (const row of rows) this.append(row);
    }
    this.syncRows();
    this.requestUpdate();
  }

  private onEdit = (event: MouseEvent) => {
    if (this.isReadOnly) return;
    const cell = event.target as HTMLElement;
    const row = cell.closest("winui-table-view-row");
    if (!row || cell.closest("button, input")) return;
    const original = cell.textContent ?? "";
    const input = document.createElement("input");
    input.className = "cell-editor";
    input.value = original;
    cell.textContent = "";
    cell.append(input);
    input.focus();
    input.select();
    const finish = (commit: boolean) => {
      cell.textContent = commit ? input.value : original;
      if (commit && input.value !== original) {
        this.dispatchEvent(
          new CustomEvent("cell-edit", {
            detail: { row, column: [...row.children].indexOf(cell), value: input.value },
            bubbles: true,
            composed: true,
          }),
        );
      }
    };
    input.addEventListener("blur", () => finish(true), { once: true });
    input.addEventListener("keydown", (key) => {
      if (key.key === "Enter") finish(true);
      if (key.key === "Escape") finish(false);
      key.stopPropagation();
    });
  };

  private onContextMenu = (event: MouseEvent) => {
    if (!this.contextFlyout || !(event.target as HTMLElement).closest("winui-table-view-row"))
      return;
    event.preventDefault();
    void showFlyout(this.contextFlyout, this);
  };

  private resize = (event: PointerEvent, index: number) => {
    if (!this.canUserResizeColumns) return;
    event.preventDefault();
    event.stopPropagation();
    const handle = event.currentTarget as HTMLElement;
    handle.setPointerCapture(event.pointerId);
    const start = event.clientX;
    const cell = (handle.parentElement as HTMLElement).getBoundingClientRect();
    const initial = cell.width;
    const move = (next: PointerEvent) => {
      this.widths[index] = Math.max(24, initial + next.clientX - start);
      this.applyTemplate();
    };
    handle.addEventListener("pointermove", move);
    handle.addEventListener("pointerup", () => handle.removeEventListener("pointermove", move), {
      once: true,
    });
  };

  private applyTemplate() {
    const count = Math.max(1, this.columns.split(",").filter((name) => name.trim()).length);
    this.style.setProperty("--table-columns", String(count));
    const template = this.widths.length
      ? Array.from({ length: count }, (_, index) => (this.widths[index] ?? 80) + "px").join(" ")
      : `repeat(${count}, minmax(0, 1fr))`;
    this.style.setProperty("--table-template", template);
  }

  protected override updated() {
    this.applyTemplate();
    const density = this.density.toLowerCase();
    const height = density === "compact" ? 24 : density === "comfortable" ? 40 : 32;
    const vertical = density === "compact" ? 2 : density === "comfortable" ? 10 : 6;
    this.style.setProperty("--table-row-height", height + "px");
    this.style.setProperty("--table-cell-padding", `${vertical}px 12px`);
    const lines = this.gridLinesVisibility.toLowerCase();
    this.style.setProperty(
      "--table-horizontal-line",
      lines === "all" || lines === "horizontal" ? "1px solid var(--winui-divider)" : "0px",
    );
    this.style.setProperty(
      "--table-vertical-line",
      lines === "all" || lines === "vertical" ? "1px solid var(--winui-divider)" : "0px",
    );
    this.style.setProperty("--table-row-background", this.rowBackground || "transparent");
    this.style.setProperty(
      "--table-alternate-row-background",
      this.alternatingRowBackground || "transparent",
    );
    this.syncEmpty();
  }

  protected override render() {
    const headers = this.columns
      .split(",")
      .map((name) => name.trim())
      .filter(Boolean);
    return html`
      <div class="header" part="header" role="row">
        ${headers.map((name, index) =>
          this.canUserSortColumns
            ? html`<button type="button" @click=${() => this.sort(index)}>
                <span
                  >${name}${this.sortColumn === index ? (this.descending ? " ↓" : " ↑") : ""}</span
                >
                ${
                  this.canUserResizeColumns
                    ? html`<i
                        class="resize"
                        aria-hidden="true"
                        @pointerdown=${(event: PointerEvent) => this.resize(event, index)}
                      ></i>`
                    : null
                }
              </button>`
            : html`<span>${name}</span>`,
        )}
      </div>
      <div class="rows" role="rowgroup"><slot></slot></div>
      <div class="empty" part="empty" hidden>${this.emptyTemplate}</div>
    `;
  }
}

/** One row: the slot holds the cells, which share the view's column template. */
@customElement("winui-table-view-row")
export class WinUITableViewRow extends WinUIElement {
  @property({ type: Boolean, reflect: true }) selected = false;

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
    return html`<slot></slot>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-table-view": WinUITableView;
    "winui-table-view-row": WinUITableViewRow;
  }
}
