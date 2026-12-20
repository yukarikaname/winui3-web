/* StandardUICommandPage.xaml.cs:77-92 -- ListViewRight opens with fifteen "List item N"
   rows, each carrying the Delete StandardUICommand. The dump keeps none of them. */
export function bindStandardUICommandSample(names: Map<string, HTMLElement>) {
  const list = names.get("ListViewRight");
  if (!list || list.tagName !== "WINUI-LIST-VIEW") return;
  list.replaceChildren(
    ...Array.from({ length: 15 }, (_, index) => {
      const item = document.createElement("winui-list-view-item");
      const row = `List item ${index}`;
      item.setAttribute("value", row);
      item.textContent = row;
      return item;
    }),
  );
}
