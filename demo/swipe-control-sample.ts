/* SwipeControlPage.xaml.cs:16-22 -- the list carries four "Swipe Item N" rows. The dump
   keeps none of them. */
export function bindSwipeControlSample(names: Map<string, HTMLElement>) {
  const list = names.get("lv");
  /* The SwipeControl and PullToRefresh pages both name their list "lv", and every binder
     runs on every page, so this one stays out of the PullToRefresh page's lists. */
  if (!list || list.tagName !== "WINUI-LIST-VIEW" || list.closest("winui-pull-to-refresh")) return;
  list.replaceChildren(
    ...[1, 2, 3, 4].map((number) => {
      const item = document.createElement("winui-list-view-item");
      const row = `Swipe Item ${number}`;
      item.setAttribute("value", row);
      item.textContent = row;
      return item;
    }),
  );
}
