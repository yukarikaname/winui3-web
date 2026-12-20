// BreadcrumbBarPage.xaml.cs: the bars carry their items from code-behind -- FoldersString for
// the first (line 27), a Folder collection for the second (_defaultFolders, lines 17-23) -- and
// the dump keeps neither. The second bar's ItemClicked trims the collection to the clicked
// crumb (lines 38-50), and ResetSampleBtn restores it.
const FOLDERS_STRING = [
  "Home",
  "Documents",
  "Design",
  "Northwind",
  "Images",
  "Folder1",
  "Folder2",
  "Folder3",
];
const DEFAULT_FOLDERS = ["Home", "Folder1", "Folder2", "Folder3"];

export function bindBreadcrumbBarSample(names: Map<string, HTMLElement>) {
  const first = names.get("BreadcrumbBar1") as (HTMLElement & { items?: unknown[] }) | undefined;
  if (first) first.items = [...FOLDERS_STRING];

  const second = names.get("BreadcrumbBar2");
  if (!second) return;
  // The page's ItemTemplate renders each Folder's Name; the light-DOM crumbs carry it directly.
  const fill = () => {
    second.replaceChildren(
      ...DEFAULT_FOLDERS.map((name) => {
        const crumb = document.createElement("winui-breadcrumb-bar-item");
        crumb.textContent = name;
        return crumb;
      }),
    );
  };
  fill();
  second.addEventListener("invoke", (event) => {
    const item = event
      .composedPath()
      .find(
        (node) => node instanceof HTMLElement && node.tagName === "WINUI-BREADCRUMB-BAR-ITEM",
      ) as HTMLElement | undefined;
    if (!item) return;
    const crumbs = [...second.querySelectorAll("winui-breadcrumb-bar-item")] as HTMLElement[];
    const index = crumbs.indexOf(item);
    if (index < 0) return;
    // BreadcrumbBar2_ItemClicked: everything after the clicked crumb is removed.
    for (let position = crumbs.length - 1; position > index; position -= 1) {
      crumbs[position].remove();
    }
  });
  names.get("ResetSampleBtn")?.addEventListener("click", fill);
}
