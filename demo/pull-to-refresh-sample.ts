/* PullToRefreshPage.xaml.cs:108-114 -- the basic example's list carries nine control names
   and the custom-icon example's eight first names. The dump keeps neither, and both lists
   carry the same x:Name, so the binder fills them in document order. */
const ITEMS1 =
  "AcrylicBrush ColorPicker NavigationView ParallaxView PersonPicture PullToRefreshPage RatingsControl RevealBrush TreeView".split(
    " ",
  );
const ITEMS2 = "Mike Ben Barbra Claire Justin Shawn Drew Lili".split(" ");

export function bindPullToRefreshSample(root: HTMLElement) {
  /* Both lists carry the same x:Name, so the names map keeps only one; the binder walks the
     rendered tree instead -- it runs before the tree reaches the document. The SwipeControl
     page names its list "lv" too, so only lists inside a PullToRefresh count. */
  const lists = [...root.querySelectorAll<HTMLElement>('[data-x-name="lv"]')].filter((list) =>
    list.closest("winui-pull-to-refresh"),
  );
  const fill = (list: HTMLElement | undefined, rows: string[]) => {
    if (!list) return;
    list.replaceChildren(
      ...rows.map((row) => {
        const item = document.createElement("winui-list-view-item");
        item.setAttribute("value", row);
        item.textContent = row;
        return item;
      }),
    );
  };
  fill(lists[0], ITEMS1);
  fill(lists[1], ITEMS2);
}
