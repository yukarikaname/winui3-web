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

/* LiveDataTable: TableViewPage.xaml.cs ticks a one-second timer and moves three random items
   by Random.Shared.Next(-15, 16); Update clamps to 0..100 and reports the applied change as
   ▲/▼/– in ChangeText, and Trend follows the change's sign. The source carries IsLiveShaping,
   so a change re-applies the sort (the Value column descending, set once at Loaded), the
   Value >= 50 filter, the Trend grouping and the ParentId hierarchy -- rows move as values
   change. The combo picks the shaping mode, the Updates toggle pauses the timer, and the Live
   shaping toggle stops the reshaping while the cells keep updating (TableViewPage.xaml.cs:
   388-489). The timer stands down once the page is gone. */
function fillLiveTable(table: TableViewHost, names: Map<string, HTMLElement>) {
  const specs = readColumns(table);
  if (!specs.length) return;
  const valueIndex = specs.findIndex(
    (spec) => spec.path === "Value" || spec.sortMember === "Value",
  );
  const changeIndex = specs.findIndex(
    (spec) => spec.path === "ChangeText" || spec.sortMember === "ChangeText",
  );
  const nameIndex = specs.findIndex((spec) => spec.path === "Name" || spec.sortMember === "Name");

  interface LiveItem {
    id: number;
    parentId: number;
    name: string;
    value: number;
    change: number;
  }
  const items: LiveItem[] = tableViewLiveItems.map((item) => ({
    id: item.Id,
    parentId: item.ParentId,
    name: item.Name,
    value: item.Value,
    change: 0,
  }));
  const changeText = (change: number) =>
    change > 0 ? `▲ ${change}` : change < 0 ? `▼ ${-change}` : "–";
  const trendOf = (item: LiveItem) =>
    item.change > 0 ? "Rising" : item.change < 0 ? "Falling" : "Steady";
  const byId = new Map(items.map((item) => [item.id, item]));
  const childrenOf = new Map<number, LiveItem[]>();
  for (const item of items) {
    if (!item.parentId) continue;
    const siblings = childrenOf.get(item.parentId) ?? [];
    siblings.push(item);
    childrenOf.set(item.parentId, siblings);
  }

  type LiveRow = HTMLElement & { expanded: boolean; depth: number; expandable: boolean };
  const rows = new Map<number, LiveRow>();
  for (const item of items) {
    const row = document.createElement("winui-table-view-row") as LiveRow;
    row.dataset.id = String(item.id);
    for (const _spec of specs) row.append(document.createElement("span"));
    rows.set(item.id, row);
  }
  type LiveHeader = HTMLElement & {
    groupId: string;
    key: string;
    itemCount: number;
    expanded: boolean;
  };
  const headers = new Map<string, LiveHeader>();
  let groupSeq = 0;

  const modeCombo = names.get("LiveShapingModeComboBox");
  const updatesToggle = names.get("LiveUpdatesToggle") as
    (HTMLElement & { checked: boolean }) | undefined;
  const shapingToggle = names.get("LiveShapingToggle") as
    (HTMLElement & { checked: boolean }) | undefined;
  const filterToggle = names.get("LiveFilterToggle") as
    (HTMLElement & { checked: boolean }) | undefined;
  /* The combo's items carry the modes as their values (Flat, Grouped, Hierarchy,
     GroupedHierarchy); the dump opens on index 0. */
  const modeAt = (index: number) =>
    ["Flat", "Grouped", "Hierarchy", "GroupedHierarchy"][index] ?? "Flat";
  let mode = modeCombo
    ? (modeCombo.getAttribute("selected") ??
      modeAt(Number(modeCombo.getAttribute("selected-index") ?? "0")))
    : "Flat";

  const paint = (item: LiveItem) => {
    const row = rows.get(item.id);
    if (!row) return;
    if (nameIndex >= 0) row.children[nameIndex].textContent = item.name;
    if (valueIndex >= 0) row.children[valueIndex].textContent = String(item.value);
    if (changeIndex >= 0) row.children[changeIndex].textContent = changeText(item.change);
  };

  const render = () => {
    const nested = mode === "Hierarchy" || mode === "GroupedHierarchy";
    const grouped = mode === "Grouped" || mode === "GroupedHierarchy";

    /* TableViewSource.Filter keeps the values of 50 or more; nested, the matching rows keep
       their ancestors so the tree stays navigable. */
    const alive = items.filter((item) => !filterToggle?.checked || item.value >= 50);
    // The Loaded handler sorts the Value column descending once; live shaping re-applies it.
    const byValueDescending = (left: LiveItem, right: LiveItem) => right.value - left.value;
    let ordered: LiveItem[];
    if (nested) {
      const keep = new Set<number>();
      for (const item of alive) {
        let current: LiveItem | undefined = item;
        while (current && !keep.has(current.id)) {
          keep.add(current.id);
          current = current.parentId ? byId.get(current.parentId) : undefined;
        }
      }
      ordered = [];
      const walk = (item: LiveItem) => {
        ordered.push(item);
        for (const child of (childrenOf.get(item.id) ?? [])
          .filter((sibling) => keep.has(sibling.id))
          .sort(byValueDescending)) {
          walk(child);
        }
      };
      // Every sibling set re-sorts; roots come first in the same descending order.
      for (const root of items
        .filter((item) => !item.parentId && keep.has(item.id))
        .sort(byValueDescending)) {
        walk(root);
      }
    } else {
      ordered = alive.slice().sort(byValueDescending);
    }
    const kept = new Set(ordered.map((item) => item.id));
    // Rows that leave the projection drop out of the DOM; their elements wait for reuse so
    // the expansion intent survives.
    for (const [id, row] of rows) if (!kept.has(id)) row.remove();

    const depthOf = new Map<number, number>();
    for (const item of ordered) {
      let depth = 0;
      if (nested) {
        let current = item;
        while (current.parentId) {
          depth += 1;
          current = byId.get(current.parentId)!;
        }
      }
      depthOf.set(item.id, depth);
      const row = rows.get(item.id)!;
      paint(item);
      if (nested) {
        if (item.parentId) row.dataset.parent = String(item.parentId);
        else delete row.dataset.parent;
        row.depth = depthOf.get(item.id) ?? 0;
        row.expandable = (childrenOf.get(item.id) ?? []).some((child) => kept.has(child.id));
      } else {
        delete row.dataset.parent;
        row.depth = 0;
        row.expandable = false;
      }
      if (!grouped) delete row.dataset.group;
    }

    const nodes: HTMLElement[] = [];
    if (grouped) {
      /* Grouping buckets the top-level rows by their Trend; each keeps its nested rows when
         the trend changes. Bucket order is first appearance in the sorted list, and the
         header counts the bucket's top-level rows (TableViewPage.xaml.cs:444-452). */
      const rootOf = (item: LiveItem): LiveItem => {
        let current = item;
        while (nested && current.parentId) current = byId.get(current.parentId)!;
        return current;
      };
      const buckets = new Map<string, { roots: number; rows: LiveItem[] }>();
      for (const item of ordered) {
        const trend = trendOf(rootOf(item));
        const bucket = buckets.get(trend) ?? { roots: 0, rows: [] };
        if (item.parentId === 0 || !nested) bucket.roots += 1;
        bucket.rows.push(item);
        buckets.set(trend, bucket);
      }
      for (const [trend, bucket] of buckets) {
        let header = headers.get(trend);
        if (!header) {
          header = document.createElement("winui-table-view-group") as LiveHeader;
          header.groupId = String(groupSeq++);
          headers.set(trend, header);
        }
        header.key = trend;
        header.itemCount = bucket.roots;
        nodes.push(header);
        for (const item of bucket.rows) {
          const row = rows.get(item.id)!;
          row.dataset.group = header.groupId;
          nodes.push(row);
        }
      }
    } else {
      for (const item of ordered) nodes.push(rows.get(item.id)!);
    }
    /* replaceChildren also drops the header bands whose trend bucket emptied -- appending
       alone would leave them on the table. */
    table.replaceChildren(...nodes);
  };

  modeCombo?.addEventListener("selection-change", (event) => {
    mode = String((event as CustomEvent).detail ?? "Flat");
    /* ApplyLiveShaping expands everything when the mode nests; later reshapes keep the
       expansion intent. */
    if (mode === "Hierarchy" || mode === "GroupedHierarchy") table.expandAllRows();
    render();
  });
  // The filter reshapes the projection the moment it changes (TableViewPage.xaml.cs:477-489).
  filterToggle?.addEventListener("toggled", () => render());

  render();
  const timer = window.setInterval(() => {
    if (!table.isConnected) {
      window.clearInterval(timer);
      return;
    }
    if (updatesToggle && !updatesToggle.checked) return;
    const touched: LiveItem[] = [];
    for (let tick = 0; tick < 3; tick++) {
      const item = items[Math.floor(Math.random() * items.length)];
      const delta = Math.floor(Math.random() * 31) - 15;
      const next = Math.min(100, Math.max(0, item.value + delta));
      item.change = next - item.value;
      item.value = next;
      touched.push(item);
    }
    if (shapingToggle && !shapingToggle.checked) {
      // Off: cells still update, but rows keep their place until the next reshaping.
      for (const item of touched) paint(item);
      return;
    }
    render();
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
  if (live) fillLiveTable(live as TableViewHost, names);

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
