import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { onChildrenChange } from "../internal/children.js";
import { showFlyout } from "../internal/flyout.js";
/* The row and group bands register themselves on import. */
import "./table-view-group.js";
import type { WinUITableViewGroup } from "./table-view-group.js";
import "./table-view-row.js";
import type { WinUITableViewRow } from "./table-view-row.js";

/** A header row over slotted TableViewRow and TableViewGroup elements. */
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
    this.addEventListener("expand-change", () => this.syncRows());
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

  private groups(): WinUITableViewGroup[] {
    return [...this.querySelectorAll<WinUITableViewGroup>("winui-table-view-group")];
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
    this.syncVisibility(rows);
  }

  /**
   * A row shows only while every ancestor in its hierarchy is expanded --
   * TableViewSource.ParentBy links rows by data-id/data-parent -- and while its group band
   * (data-group -> group-id) is expanded. Rows without either link are flat and always show.
   */
  private syncVisibility(rows: WinUITableViewRow[]) {
    const byId = new Map(rows.map((row) => [row.dataset.id ?? "", row]));
    const groups = new Map(this.groups().map((group) => [group.groupId, group]));
    for (const row of rows) {
      let visible = true;
      let parentId = row.dataset.parent;
      while (parentId !== undefined) {
        const parent = byId.get(parentId);
        if (!parent || !parent.expanded) {
          visible = false;
          break;
        }
        parentId = parent.dataset.parent;
      }
      const groupId = row.dataset.group;
      if (visible && groupId !== undefined) {
        const group = groups.get(groupId);
        if (group && !group.expanded) visible = false;
      }
      row.toggleAttribute("hidden", !visible);
    }
  }

  /** TableView.ExpandAllGroups/CollapseAllGroups: the group headers only, hierarchy untouched. */
  expandAllGroups() {
    this.setGroupsExpanded(true);
  }

  collapseAllGroups() {
    this.setGroupsExpanded(false);
  }

  /** TableView.ExpandAllRows/CollapseAllRows: the hierarchy rows; group headers stay as they are. */
  expandAllRows() {
    this.setRowsExpanded(true);
  }

  collapseAllRows() {
    this.setRowsExpanded(false);
  }

  private setGroupsExpanded(expanded: boolean) {
    for (const group of this.groups()) group.expanded = expanded;
    this.syncRows();
  }

  private setRowsExpanded(expanded: boolean) {
    for (const row of this.rows()) row.expanded = expanded;
    this.syncRows();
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
    const all = this.rows();
    if (!all.length) return;
    const current =
      all.find((row) => row.matches(":focus")) ?? all.find((row) => row.selected) ?? all[0];
    /* Navigation walks the visible rows; the hierarchy keys follow the page's description --
       Right expands a collapsed parent, Left collapses an expanded one or steps to the
       parent, and * expands everything below the focused row. */
    const rows = all.filter((row) => !row.hasAttribute("hidden"));
    let index = Math.max(0, rows.indexOf(current));
    /* A focused group band answers its own expand keys; the arrow keys that reach here start
       from the first visible row below the band. */
    const focusedGroup = (event.target as HTMLElement).closest?.("winui-table-view-group");
    if (focusedGroup) {
      index = rows.findIndex(
        (row) => focusedGroup.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING,
      );
      if (index < 0) return;
    }
    let next: WinUITableViewRow | undefined;
    if (event.key === "ArrowDown") next = rows[Math.min(rows.length - 1, index + 1)];
    else if (event.key === "ArrowUp") next = rows[Math.max(0, index - 1)];
    else if (event.key === "Home") next = rows[0];
    else if (event.key === "End") next = rows[rows.length - 1];
    else if (event.key === "ArrowRight") {
      if (current.expandable && !current.expanded) {
        event.preventDefault();
        current.expanded = true;
        this.syncRows();
        return;
      }
      next = rows[Math.min(rows.length - 1, index + 1)];
    } else if (event.key === "ArrowLeft") {
      if (current.expanded) {
        event.preventDefault();
        current.expanded = false;
        this.syncRows();
        return;
      }
      const parentId = current.dataset.parent;
      next = parentId
        ? all.find((row) => row.dataset.id === parentId)
        : rows[Math.max(0, index - 1)];
    } else if (event.key === "*") {
      const id = current.dataset.id;
      if (id === undefined) return;
      event.preventDefault();
      // The focused row opens first, or its children would stay behind a collapsed ancestor.
      if (current.expandable) current.expanded = true;
      const expandBelow = (parent: string) => {
        for (const row of all) {
          if (row.dataset.parent === parent) {
            row.expanded = true;
            expandBelow(row.dataset.id ?? "");
          }
        }
      };
      expandBelow(id);
      this.syncRows();
      return;
    } else if (event.key === " " || event.key === "Enter") {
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
    /* The group band shares the density ramp (TableView_themeresources.xaml:59-69); its text
       padding sits one pixel inside the band padding on each side. */
    this.style.setProperty("--table-group-min-height", height + "px");
    this.style.setProperty("--table-group-padding", `${vertical}px 12px ${vertical}px 4px`);
    this.style.setProperty("--table-group-text-padding", `${vertical - 1}px 0 ${vertical + 1}px 0`);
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

declare global {
  interface HTMLElementTagNameMap {
    "winui-table-view": WinUITableView;
  }
}
