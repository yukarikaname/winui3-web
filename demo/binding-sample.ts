import { bindingListItems } from "./binding-data.generated.js";

/* BindingPage.xaml.cs:31-60 fills ListDetailListView's ItemsSource with four
   ListDetailItem objects, and the page's detail pane binds the selected item's Title,
   DateCreatedFormatted and Text (BindingPage.xaml:172-215). ListDetailItem formats the
   date as "MMM d, yyyy h:mm tt" (BindingPage.xaml.cs:136); the demo runs in English, so
   the months are the en-US abbreviations. The dump keeps neither the items nor the
   DataContext bindings, so the binder fills the list and mirrors the selection into the
   pane's three text blocks. */
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const formatDate = (iso: string) => {
  const date = new Date(iso);
  const hours = date.getHours() % 12 || 12;
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()} ${hours}:${minutes} ${date.getHours() < 12 ? "AM" : "PM"}`;
};

type ListHost = HTMLElement & { selected: number };

export function bindBindingSample(names: Map<string, HTMLElement>) {
  const list = names.get("ListDetailListView") as ListHost | undefined;
  if (!list || list.tagName !== "WINUI-LIST-VIEW") return;

  list.replaceChildren(
    ...bindingListItems.map((item) => {
      const row = document.createElement("winui-list-view-item");
      row.setAttribute("value", item.Title);
      // The ItemTemplate's StackPanel: Padding 4, Spacing 2, the SemiBold title over the
      // caption-formatted date.
      const panel = document.createElement("div");
      Object.assign(panel.style, {
        display: "flex",
        flexDirection: "column",
        gap: "2px",
        padding: "4px",
      });
      const title = document.createElement("span");
      title.textContent = item.Title;
      title.style.fontWeight = "600";
      const date = document.createElement("span");
      date.textContent = formatDate(item.DateCreated);
      Object.assign(date.style, {
        fontSize: "var(--winui-text-caption)",
        lineHeight: "var(--winui-leading-caption)",
        color: "var(--winui-text-secondary)",
      });
      panel.append(title, date);
      row.append(panel);
      return row;
    }),
  );
  // The dump's SelectedIndex 0 opens on the first item.
  list.selected = 0;

  /* The detail pane is the grid's other column; its three text blocks take the title, the
     formatted date and the text of whatever row the list selects. */
  const grid = list.parentElement;
  const pane = grid ? [...grid.children].find((child) => child !== list) : undefined;
  const blocks = pane ? [...pane.children] : [];
  const show = (index: number) => {
    const item = bindingListItems[index];
    if (!item) return;
    if (blocks[0]) (blocks[0] as HTMLElement).textContent = item.Title;
    if (blocks[1]) (blocks[1] as HTMLElement).textContent = formatDate(item.DateCreated);
    if (blocks[2]) (blocks[2] as HTMLElement).textContent = item.Text;
  };
  show(0);
  list.addEventListener("selection-change", (event) => {
    show(Number((event as CustomEvent).detail ?? 0));
  });
}
