// TableViewPage.xaml.cs: every table's ItemsSource is a code-behind collection --
// TableViewSampleItem.CreateItems() for the flat tables and a thousand-item set for
// Presentation -- and the dump keeps neither. The rows are filled from the generated data
// along the column descriptors the renderer captured: Binding paths for plain cells, the
// template columns' SortMemberPath for the custom cells.
import {
  tableViewHierarchyItems,
  tableViewLiveItems,
  tableViewSetItems,
} from "./table-view-data.generated.js";

type Item = (typeof tableViewSetItems)[number];
type HierarchyItem = (typeof tableViewHierarchyItems)[number];

interface ColumnSpec {
  path: string;
  template: boolean;
  sortMember: string;
}

/* The tables whose columns bind to plain TableViewSampleItem fields. FilteringGrouping,
   Hierarchy, Live and the templated CustomColumns carry other sources and get their own
   fillers below. */
const FLAT_TABLES: Array<[string, number]> = [
  ["BasicTable", 5],
  ["ContextMenuTable", 5],
  ["EditingTable", 5],
  ["PresentationTable", 1000],
];

const readColumns = (table: HTMLElement): ColumnSpec[] => {
  try {
    return JSON.parse(table.dataset.columnJson ?? "[]") as ColumnSpec[];
  } catch {
    return [];
  }
};

/** PersonPicture derives its initials from the display name, two words at most. */
const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0])
    .join("")
    .toUpperCase();

/* CustomColumnsTable's template columns, per TableViewPage.xaml: the Item column pairs a
   32px PersonPicture with the name over its category, Status is a subtle-fill badge, Value
   is a progress bar beside its number, and Rating is a read-only RatingControl. */
function customCell(spec: ColumnSpec, item: Item): HTMLElement {
  if (!spec.template) {
    const cell = document.createElement("span");
    cell.textContent = String((item as Record<string, unknown>)[spec.path] ?? "");
    return cell;
  }
  switch (spec.sortMember) {
    case "Name": {
      const row = document.createElement("div");
      Object.assign(row.style, {
        display: "flex",
        alignItems: "center",
        gap: "12px",
        padding: "6px 12px",
      });
      const picture = document.createElement("winui-person-picture");
      picture.setAttribute("initials", initials(item.Name));
      Object.assign(picture.style, { width: "32px", height: "32px", flexShrink: "0" });
      const lines = document.createElement("div");
      const name = document.createElement("span");
      name.textContent = item.Name;
      Object.assign(name.style, { display: "block", fontWeight: "600" });
      const category = document.createElement("span");
      category.textContent = item.Category;
      Object.assign(category.style, {
        display: "block",
        fontSize: "var(--winui-text-caption)",
        lineHeight: "var(--winui-leading-caption)",
        color: "var(--winui-text-secondary)",
      });
      lines.append(name, category);
      row.append(picture, lines);
      return row;
    }
    case "Status": {
      const badge = document.createElement("span");
      badge.textContent = item.Status;
      Object.assign(badge.style, {
        display: "inline-block",
        margin: "0 12px",
        padding: "4px 8px",
        background: "var(--winui-subtle-fill-secondary)",
        borderRadius: "4px",
        fontSize: "var(--winui-text-caption)",
        lineHeight: "var(--winui-leading-caption)",
      });
      return badge;
    }
    case "Value": {
      const row = document.createElement("div");
      Object.assign(row.style, {
        display: "flex",
        alignItems: "center",
        gap: "12px",
        padding: "0 12px",
      });
      const bar = document.createElement("winui-progress-bar");
      (bar as HTMLElement & { value: number }).value = item.Value / 100;
      Object.assign(bar.style, { flex: "1" });
      const text = document.createElement("span");
      text.textContent = String(item.Value);
      Object.assign(text.style, { minWidth: "32px", textAlign: "end" });
      row.append(bar, text);
      return row;
    }
    case "Rating": {
      const rating = document.createElement("winui-rating-control");
      rating.setAttribute("is-read-only", "");
      /* The gallery's 180px column fits the real control: CalculateActualRatingWidth
         (RatingControl.cpp:963-969) is MaxRating*ActualRatingFontSize + (MaxRating-1)*
         ItemSpacing = 5*16 + 4*8 = 112px, the actual item size being half the 32px rendering
         size (RatingControl.cpp:51-54). The page default's 32px stars lay out 192px wide and
         overflow this narrow column, so the cell renders the stars at the source's actual item
         size -- 112px with the template's attested 8px spacing (RatingControl.xaml:62). */
      rating.setAttribute("star-size", "16");
      (rating as HTMLElement & { value: number }).value = item.Rating;
      Object.assign(rating.style, { margin: "0 12px" });
      return rating;
    }
  }
  return document.createElement("span");
}

/* LiveDataTable: TableViewPage.xaml.cs ticks a one-second timer and moves three random
   items by Random.Shared.Next(-15, 16); Update clamps to 0..100 and reports the applied
   change as ▲/▼/– in ChangeText. The timer stands down once the page is gone. */
function fillLiveTable(table: HTMLElement) {
  const specs = readColumns(table);
  if (!specs.length) return;
  const rows = tableViewLiveItems.map(() => {
    const row = document.createElement("winui-table-view-row");
    for (const spec of specs) {
      const cell = document.createElement("span");
      cell.textContent = spec.sortMember === "ChangeText" || spec.path === "ChangeText" ? "–" : "";
      row.append(cell);
    }
    return row;
  });
  const valueIndex = specs.findIndex(
    (spec) => spec.path === "Value" || spec.sortMember === "Value",
  );
  const changeIndex = specs.findIndex(
    (spec) => spec.path === "ChangeText" || spec.sortMember === "ChangeText",
  );
  const nameIndex = specs.findIndex((spec) => spec.path === "Name" || spec.sortMember === "Name");
  rows.forEach((row, index) => {
    if (nameIndex >= 0) row.children[nameIndex].textContent = tableViewLiveItems[index].Name;
    if (valueIndex >= 0)
      row.children[valueIndex].textContent = String(tableViewLiveItems[index].Value);
  });
  table.replaceChildren(...rows);

  const values = tableViewLiveItems.map((item) => item.Value);
  const timer = window.setInterval(() => {
    if (!table.isConnected) {
      window.clearInterval(timer);
      return;
    }
    for (let tick = 0; tick < 3; tick++) {
      const index = Math.floor(Math.random() * values.length);
      const delta = Math.floor(Math.random() * 31) - 15;
      const next = Math.min(100, Math.max(0, values[index] + delta));
      const change = next - values[index];
      values[index] = next;
      if (valueIndex >= 0) rows[index].children[valueIndex].textContent = String(next);
      if (changeIndex >= 0) {
        rows[index].children[changeIndex].textContent =
          change > 0 ? `▲ ${change}` : change < 0 ? `▼ ${-change}` : "–";
      }
    }
  }, 1000);
}

/* HierarchyTable: TableViewSource.ParentBy links the flat collection by Id/ParentId. The
   binder lays the rows out pre-order with their depth, parent and expandable flags; the view
   hides a row while any ancestor is collapsed, and the rows start collapsed. */
function fillHierarchyTable(table: HTMLElement) {
  const specs = readColumns(table);
  if (!specs.length) return;
  const byId = new Map(tableViewHierarchyItems.map((item) => [item.Id, item]));
  const depthOf = (item: HierarchyItem): number => {
    let depth = 0;
    let parent = byId.get(item.ParentId);
    while (parent) {
      depth += 1;
      parent = byId.get(parent.ParentId);
    }
    return depth;
  };
  const rows = tableViewHierarchyItems.map((item) => {
    const row = document.createElement("winui-table-view-row") as HTMLElement & {
      depth: number;
      expandable: boolean;
    };
    row.dataset.id = String(item.Id);
    if (item.ParentId) row.dataset.parent = String(item.ParentId);
    row.depth = depthOf(item);
    row.expandable = tableViewHierarchyItems.some((child) => child.ParentId === item.Id);
    for (const spec of specs) {
      const cell = document.createElement("span");
      cell.textContent = String((item as Record<string, unknown>)[spec.path] ?? "");
      row.append(cell);
    }
    return row;
  });
  table.replaceChildren(...rows);
}

/* FilteringGroupingTable: one TableViewSource filters and groups the same collection.
   FilterBox_TextChanged trims the text and keeps items whose Name or Category contains it,
   case-insensitively; ApplyGrouping groups by Category while the combo sits at index 1, the
   gallery's default. Buckets keep first-appearance order (ShapingHelpers BucketizeToGroups)
   and start expanded (RowExpansionModel m_defaultExpanded true). */
type TableViewHost = HTMLElement & {
  emptyTemplate: HTMLElement | null;
  expandAllGroups(): void;
  collapseAllGroups(): void;
  expandAllRows(): void;
  collapseAllRows(): void;
};

function fillFilteringGroupingTable(table: TableViewHost, names: Map<string, HTMLElement>) {
  const specs = readColumns(table);
  if (!specs.length) return;
  const items = tableViewSetItems.slice(0, 12);

  /* TableViewPage.xaml:162-169 -- the EmptyTemplate text shows when the filter keeps nothing. */
  const empty = document.createElement("span");
  empty.textContent = "No items match the filter.";
  Object.assign(empty.style, { display: "block", margin: "24px", textAlign: "center" });
  table.emptyTemplate = empty;

  const rowOf = (item: Item, groupId?: string) => {
    const row = document.createElement("winui-table-view-row");
    if (groupId !== undefined) row.dataset.group = groupId;
    for (const spec of specs) {
      const cell = document.createElement("span");
      cell.textContent = String((item as Record<string, unknown>)[spec.path] ?? "");
      row.append(cell);
    }
    return row;
  };

  const rebuild = (filter: string, grouped: boolean) => {
    const text = filter.trim().toLowerCase();
    const kept = text
      ? items.filter(
          (item) =>
            item.Name.toLowerCase().includes(text) || item.Category.toLowerCase().includes(text),
        )
      : items;
    const nodes: HTMLElement[] = [];
    if (grouped) {
      const buckets = new Map<string, Item[]>();
      for (const item of kept) {
        const bucket = buckets.get(item.Category) ?? [];
        bucket.push(item);
        buckets.set(item.Category, bucket);
      }
      let groupId = 0;
      for (const [category, bucketItems] of buckets) {
        const header = document.createElement("winui-table-view-group") as HTMLElement & {
          groupId: string;
          key: string;
          itemCount: number;
        };
        header.groupId = String(groupId);
        header.key = category;
        header.itemCount = bucketItems.length;
        nodes.push(header);
        for (const item of bucketItems) nodes.push(rowOf(item, String(groupId)));
        groupId += 1;
      }
    } else {
      for (const item of kept) nodes.push(rowOf(item));
    }
    table.replaceChildren(...nodes);
  };

  const box = names.get("FilterBox") as (HTMLElement & { value?: string }) | undefined;
  const combo = names.get("GroupByComboBox");
  /* ApplyGrouping reads SelectedIndex; the dump's 1 is Category, the gallery default. */
  let grouped = combo ? Number(combo.getAttribute("selected-index") ?? "1") === 1 : true;
  rebuild(box?.value ?? "", grouped);

  box?.addEventListener("input", () => rebuild(box.value ?? "", grouped));
  combo?.addEventListener("selection-change", (event) => {
    grouped = (event as CustomEvent).detail !== "None";
    rebuild(box?.value ?? "", grouped);
  });

  /* TableViewPage.xaml:190-201 wires the page's two group buttons to
     TableView.ExpandAllGroups/CollapseAllGroups. The dump carries them without an x:Name, so
     the aria-label the renderer took from their Name is what locates them. */
  const example = table.closest(".x-example");
  example
    ?.querySelector('winui-button[aria-label="Expand all groups"]')
    ?.addEventListener("click", () => table.expandAllGroups());
  example
    ?.querySelector('winui-button[aria-label="Collapse all groups"]')
    ?.addEventListener("click", () => table.collapseAllGroups());
}

/* HierarchyFilterBox_TextChanged keeps the rows whose Name contains the text, case-insensitively,
   plus the ancestors that keep them reachable; the ancestors stay expanded while the filter is
   active, and clearing restores the expansion state the rows had before it (TableViewPage.xaml.cs:
   203-217). Filtering the source removes rows from the projection, so the non-matching rows leave
   the table's DOM and return when the filter clears. */
function wireHierarchyFilter(table: TableViewHost, names: Map<string, HTMLElement>) {
  const box = names.get("HierarchyFilterBox") as (HTMLElement & { value?: string }) | undefined;
  if (!box) return;
  type Row = HTMLElement & { expanded: boolean };
  const specs = readColumns(table);
  const nameIndex = Math.max(
    0,
    specs.findIndex((spec) => spec.path === "Name"),
  );
  const rows = [...table.querySelectorAll<Row>("winui-table-view-row")];
  const byId = new Map(rows.map((row) => [row.dataset.id ?? "", row]));
  let snapshot: Map<Row, boolean> | null = null;

  const apply = () => {
    const query = (box.value ?? "").trim().toLowerCase();
    if (!query) {
      if (snapshot) {
        for (const [row, expanded] of snapshot) row.expanded = expanded;
        snapshot = null;
      }
      table.replaceChildren(...rows);
      return;
    }
    if (!snapshot) snapshot = new Map(rows.map((row) => [row, row.expanded]));
    const keep = new Set<Row>();
    for (const row of rows) {
      if (!(row.children[nameIndex]?.textContent ?? "").toLowerCase().includes(query)) continue;
      // The row and every ancestor above it stay in the projection.
      let current: Row | undefined = row;
      while (current && !keep.has(current)) {
        keep.add(current);
        current = byId.get(current.dataset.parent ?? "");
      }
    }
    for (const row of keep) row.expanded = true;
    table.replaceChildren(...rows.filter((row) => keep.has(row)));
  };

  box.addEventListener("input", apply);
}

export function bindTableViewSample(names: Map<string, HTMLElement>) {
  for (const [name, count] of FLAT_TABLES) {
    const table = names.get(name);
    if (!table) continue;
    const paths = readColumns(table)
      .map((column) => column.path)
      .filter(Boolean);
    if (!paths.length) continue;
    const items: Item[] = tableViewSetItems.slice(0, count);
    const rows = items.map((item) => {
      const row = document.createElement("winui-table-view-row");
      for (const path of paths) {
        const cell = document.createElement("span");
        cell.textContent = String((item as Record<string, unknown>)[path] ?? "");
        row.append(cell);
      }
      return row;
    });
    table.replaceChildren(...rows);
  }

  const custom = names.get("CustomColumnsTable");
  if (custom) {
    const specs = readColumns(custom);
    if (specs.length) {
      const rows = tableViewSetItems.slice(0, 5).map((item) => {
        const row = document.createElement("winui-table-view-row");
        for (const spec of specs) row.append(customCell(spec, item));
        return row;
      });
      custom.replaceChildren(...rows);
    }
  }

  const live = names.get("LiveDataTable");
  if (live) fillLiveTable(live);

  const hierarchy = names.get("HierarchyTable");
  if (hierarchy) {
    fillHierarchyTable(hierarchy as TableViewHost);
    wireHierarchyFilter(hierarchy as TableViewHost, names);
    /* The dump's Expand all rows / Collapse all rows buttons call TableView.ExpandAllRows and
       CollapseAllRows (TableViewPage.xaml.cs:222-230); like the group buttons they carry no
       x:Name, so the aria-label the renderer took from Name locates them. */
    const example = hierarchy.closest(".x-example");
    example
      ?.querySelector('winui-button[aria-label="Expand all rows"]')
      ?.addEventListener("click", () => (hierarchy as TableViewHost).expandAllRows());
    example
      ?.querySelector('winui-button[aria-label="Collapse all rows"]')
      ?.addEventListener("click", () => (hierarchy as TableViewHost).collapseAllRows());
  }

  const filtering = names.get("FilteringGroupingTable");
  if (filtering) fillFilteringGroupingTable(filtering as TableViewHost, names);
}
