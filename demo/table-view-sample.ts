// TableViewPage.xaml.cs: every table's ItemsSource is a code-behind collection --
// TableViewSampleItem.CreateItems() for the flat tables and a thousand-item set for
// Presentation -- and the dump keeps neither. The rows are filled from the generated data
// along the Binding paths the renderer captured per column.
import { tableViewSetItems } from "./table-view-data.generated.js";

type Item = (typeof tableViewSetItems)[number];

/* The tables whose columns bind to plain TableViewSampleItem fields. FilteringGrouping,
   Hierarchy, Live and the templated CustomColumns carry other sources and stay as they are. */
const FLAT_TABLES: Array<[string, number]> = [
  ["BasicTable", 5],
  ["ContextMenuTable", 5],
  ["EditingTable", 5],
  ["PresentationTable", 1000],
];

export function bindTableViewSample(names: Map<string, HTMLElement>) {
  for (const [name, count] of FLAT_TABLES) {
    const table = names.get(name);
    if (!table) continue;
    const paths = (table.dataset.columnPaths ?? "").split(",").filter(Boolean);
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
}
