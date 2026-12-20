/* ThemeTransitionPage.xaml.cs:20-28 and 48-57 -- AddRemoveListView opens with "Item 0..9"
   (the _itemCount of 10) and ContentList with "Item 0..4"; the add, remove and refresh
   buttons reshape them afterwards. The dump keeps neither list's items. */
export function bindThemeTransitionSample(names: Map<string, HTMLElement>) {
  const fill = (name: string, rows: string[]) => {
    const list = names.get(name);
    if (!list || list.tagName !== "WINUI-LIST-VIEW") return;
    list.replaceChildren(
      ...rows.map((row) => {
        const item = document.createElement("winui-list-view-item");
        item.setAttribute("value", row);
        item.textContent = row;
        return item;
      }),
    );
  };
  fill(
    "AddRemoveListView",
    Array.from({ length: 10 }, (_, index) => `Item ${index}`),
  );
  fill(
    "ContentList",
    Array.from({ length: 5 }, (_, index) => `Item ${index}`),
  );
}
