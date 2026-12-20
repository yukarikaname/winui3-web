import { assetUrl } from "./base.js";
import { imageFeedItems } from "./image-feed-data.generated.js";
import { hideFlyout, showFlyout } from "../src/internal/flyout.js";

type Contact = {
  firstName: string;
  lastName: string;
  company: string;
  name: string;
  index: number;
};
type ContactGroup = { key: string; items: Contact[] };
type ListHost = HTMLElement & {
  groupStyle: { headerTemplate?: (group: string) => unknown } | null;
};

function contactTemplate(contact: Contact) {
  const grid = document.createElement("div");
  grid.style.display = "grid";
  grid.style.gridTemplateColumns = "32px minmax(0, 1fr)";
  grid.style.columnGap = "12px";
  const avatar = document.createElement("div");
  avatar.className = "x-shape";
  avatar.style.cssText =
    "width:32px;height:32px;margin:6px;border-radius:50%;background:var(--winui-control-strong-fill)";
  avatar.setAttribute("aria-hidden", "true");
  const name = document.createElement("winui-text-block");
  name.textContent = contact.name;
  name.style.marginTop = "6px";
  const company = document.createElement("winui-text-block");
  company.textContent = contact.company;
  company.style.gridRow = "2";
  company.style.gridColumn = "2";
  company.style.marginBottom = "6px";
  grid.append(avatar, name, company);
  return grid;
}

function titleTemplate(key: string) {
  const title = document.createElement("winui-text-block");
  title.setAttribute("size", "title");
  title.textContent = key;
  return title;
}

/** Contact.GetContactsAsync/GetContactsGroupedAsync and StickySwitch, mapped by x:Name. */
export function bindListViewSample(names: Map<string, HTMLElement>) {
  const candidate = names.get("GroupedListViewCtrl") as ListHost | undefined;
  const grouped = candidate?.tagName === "WINUI-LIST-VIEW" ? candidate : undefined;
  const baseCandidate = names.get("BaseExample");
  const base = baseCandidate?.tagName === "WINUI-LIST-VIEW" ? baseCandidate : undefined;
  const selectionCandidate = names.get("Control2");
  const selection =
    selectionCandidate?.tagName === "WINUI-LIST-VIEW" ? selectionCandidate : undefined;
  if (!grouped && !base && !selection) return;
  if (grouped) grouped.groupStyle = { headerTemplate: titleTemplate };

  void fetch(assetUrl("contacts.json"))
    .then((response) => response.json())
    .then((groups: ContactGroup[]) => {
      const contacts = groups.flatMap((group) => group.items).sort((a, b) => a.index - b.index);
      const populate = (list: HTMLElement | undefined, detailed: boolean) => {
        if (!list || list.dataset.contactsLoaded) return;
        list.dataset.contactsLoaded = "true";
        for (const contact of contacts) {
          const item = document.createElement("winui-list-view-item");
          item.setAttribute("value", contact.name);
          if (detailed) item.append(contactTemplate(contact));
          else item.textContent = contact.name;
          list.append(item);
        }
      };
      populate(base, false);
      populate(selection, true);
      if (grouped && !grouped.dataset.contactsLoaded) {
        grouped.dataset.contactsLoaded = "true";
        for (const group of groups) {
          for (const contact of group.items) {
            const item = document.createElement("winui-list-view-item");
            item.setAttribute("value", contact.name);
            item.setAttribute("group", group.key);
            item.append(contactTemplate(contact));
            grouped.append(item);
          }
        }
      }

      /* ListViewPage.xaml.cs:50-95 -- the remaining lists carry the same contacts or
         strings built from them: the two drag-and-drop lists, the filterable list, the
         context-menu list and the two scroll lists. The dump keeps none of the items. */
      populate(names.get("DragDropListView"), true);
      populate(names.get("ContextMenuList"), true);
      populate(names.get("FilteredListView"), true);

      const fixed = names.get("DragDropListView2");
      if (fixed && !fixed.dataset.contactsLoaded) {
        fixed.dataset.contactsLoaded = "true";
        // DragDropListView2 carries the three fixed contacts (ListViewPage.xaml.cs:59-62).
        const fixedContacts: Contact[] = [
          {
            firstName: "John",
            lastName: "Doe",
            company: "ABC Printers",
            name: "John Doe",
            index: 0,
          },
          {
            firstName: "Jane",
            lastName: "Doe",
            company: "XYZ Refrigerators",
            name: "Jane Doe",
            index: 1,
          },
          {
            firstName: "Santa",
            lastName: "Claus",
            company: "North Pole Toy Factory Inc.",
            name: "Santa Claus",
            index: 2,
          },
        ];
        for (const contact of fixedContacts) {
          const item = document.createElement("winui-list-view-item");
          item.setAttribute("value", contact.name);
          item.append(contactTemplate(contact));
          fixed.append(item);
        }
      }

      // The scroll lists carry "N. Name" strings; ScrollIntoViewListView seeds ten copies
      // numbered 1..270 so the long list makes scrolling interesting (ListViewPage.xaml.cs:
      // 73-89).
      const populateStrings = (name: string, copies: number) => {
        const list = names.get(name);
        if (!list || list.dataset.contactsLoaded) return;
        list.dataset.contactsLoaded = "true";
        let number = 1;
        for (let copy = 0; copy < copies; copy++) {
          for (const contact of contacts) {
            const item = document.createElement("winui-list-view-item");
            const row = `${number++}. ${contact.name}`;
            item.setAttribute("value", row);
            item.textContent = row;
            list.append(item);
          }
        }
      };
      populateStrings("RestoreScrollListView", 1);
      populateStrings("ScrollIntoViewListView", 10);

      /* Control4 -- the ListviewImages example -- carries the eight image-feed rows
         CustomDataObject.GetDataObjects() builds (ConnectedAnimationPage.xaml.cs:83-106).
         The ItemTemplate pairs the max-100px Fill image with the title, the trimmed
         description and the Views/Likes caption row (ListViewPage.xaml:366-415). */
      const feed = names.get("Control4");
      if (feed && feed.tagName === "WINUI-LIST-VIEW") {
        feed.replaceChildren(
          ...imageFeedItems.map((item) => {
            const row = document.createElement("winui-list-view-item");
            row.setAttribute("value", item.Title);
            const grid = document.createElement("div");
            Object.assign(grid.style, {
              display: "grid",
              gridTemplateColumns: "minmax(150px, auto) minmax(0, 1fr)",
              margin: "0 12px",
            });
            grid.setAttribute("aria-label", item.Title);
            const image = document.createElement("img");
            image.src = assetUrl(item.ImageLocation);
            image.alt = "";
            Object.assign(image.style, {
              width: "100%",
              maxHeight: "100px",
              objectFit: "fill",
            });
            const lines = document.createElement("div");
            Object.assign(lines.style, {
              display: "flex",
              flexDirection: "column",
              margin: "0 0 0 12px",
              minWidth: "0",
            });
            const title = document.createElement("span");
            title.textContent = item.Title;
            Object.assign(title.style, {
              margin: "0 0 6px",
              fontSize: "14px",
              fontWeight: "600",
              lineHeight: "20px",
            });
            const description = document.createElement("span");
            description.textContent = item.Description;
            Object.assign(description.style, {
              width: "350px",
              maxHeight: "60px",
              margin: "0 0 10px",
              lineHeight: "20px",
              overflow: "hidden",
              display: "-webkit-box",
              WebkitLineClamp: "3",
              WebkitBoxOrient: "vertical",
            });
            const stats = document.createElement("div");
            Object.assign(stats.style, { display: "flex", alignItems: "baseline" });
            const caption = (text: string, marginLeft?: string) => {
              const span = document.createElement("span");
              span.textContent = text;
              Object.assign(span.style, {
                fontSize: "var(--winui-text-caption)",
                lineHeight: "var(--winui-leading-caption)",
                color: "var(--winui-text-secondary)",
                whiteSpace: "pre",
              });
              if (marginLeft) span.style.marginLeft = marginLeft;
              return span;
            };
            stats.append(
              caption(String(item.Views)),
              caption(" Views "),
              caption(" · "),
              caption(String(item.Likes), "5px"),
              caption(" Likes"),
            );
            lines.append(title, description, stats);
            grid.append(image, lines);
            row.append(grid);
            return row;
          }),
        );
      }

      // OnFilterChanged keeps the contacts whose first name, last name and company all
      // contain the three boxes' text, case-insensitively (ListViewPage.xaml.cs:283-303);
      // the list's item hides for the rows it does not keep.
      const filteredList = names.get("FilteredListView");
      if (filteredList?.dataset.contactsLoaded) {
        const boxes = ["FilterByFirstName", "FilterByLastName", "FilterByCompany"].map(
          (name) => names.get(name) as (HTMLElement & { value?: string }) | undefined,
        );
        const rows = [...filteredList.querySelectorAll<HTMLElement>("winui-list-view-item")];
        const applyFilter = () => {
          const [first, last, company] = boxes.map((box) =>
            (box?.value ?? "").trim().toLowerCase(),
          );
          rows.forEach((row, index) => {
            const contact = contacts[index];
            row.toggleAttribute(
              "hidden",
              !contact ||
                !(
                  contact.firstName.toLowerCase().includes(first) &&
                  contact.lastName.toLowerCase().includes(last) &&
                  contact.company.toLowerCase().includes(company)
                ),
            );
          });
        };
        for (const box of boxes) box?.addEventListener("input", applyFilter);
      }
    });

  const selectionMode = selection
    ?.closest(".x-example")
    ?.querySelector('winui-combo-box[header="SelectionMode"]');
  if (selection && selectionMode) {
    // SelectionModeComboBox_SelectionChanged maps the four source strings directly.
    selectionMode.addEventListener("selection-change", (event) => {
      (selection as any).selectionMode = String(
        (event as CustomEvent<string>).detail,
      ).toLowerCase();
    });
  }

  const sticky = names.get("StickySwitch");
  const list = names.get("GroupedListViewCtrl");
  if (sticky && list) {
    const update = () => list.toggleAttribute("sticky-groups", (sticky as any).checked === true);
    sticky.addEventListener("toggled", update);
    update();
  }

  /* ListViewPage.xaml's inverted example: InvertedListView aligns its ItemsStackPanel to
     the bottom with KeepLastItemInView, the MessageViewTemplate bubbles each message in a
     350px SystemColorHighlight panel -- the accent pair here, the legacy highlight resolves
     to the theme accent -- and the Send/Receive buttons add right- and left-aligned
     "Message N" rows (ListViewPage.xaml.cs:35-40, 307-320). The constructor seeds the
     first message so the list is not empty. */
  const inverted = names.get("InvertedListView") as
    (HTMLElement & { panelAlignment: string }) | undefined;
  if (inverted && inverted.tagName === "WINUI-LIST-VIEW") {
    inverted.panelAlignment = "end";
    const formatNow = () => {
      const date = new Date();
      const hours = date.getHours() % 12 || 12;
      return `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()} ${hours}:${String(date.getMinutes()).padStart(2, "0")}:${String(date.getSeconds()).padStart(2, "0")} ${date.getHours() < 12 ? "AM" : "PM"}`;
    };
    let messageNumber = 0;
    const addMessage = (justify: "flex-start" | "flex-end") => {
      messageNumber += 1;
      const item = document.createElement("winui-list-view-item");
      const grid = document.createElement("div");
      Object.assign(grid.style, { margin: "4px", display: "flex", justifyContent: justify });
      const bubble = document.createElement("div");
      Object.assign(bubble.style, {
        width: "350px",
        minHeight: "75px",
        padding: "0 0 10px 10px",
        background: "var(--winui-accent)",
        borderRadius: "4px",
        color: "var(--winui-text-on-accent)",
      });
      const text = document.createElement("div");
      text.textContent = `Message ${messageNumber}`;
      Object.assign(text.style, { padding: "10px 0 0", fontSize: "20px" });
      const date = document.createElement("div");
      date.textContent = formatNow();
      Object.assign(date.style, { padding: "0 0 10px", fontSize: "15px" });
      bubble.append(text, date);
      grid.append(bubble);
      item.append(grid);
      inverted.append(item);
      /* KeepLastItemInView: the newest message stays in view. The bind-time seed runs
         before the element's first update, so its render root does not exist yet -- the
         bottom-aligned spacer already shows it, and later additions scroll for real. */
      const renderRoot = (inverted as unknown as HTMLElement & { renderRoot?: ShadowRoot })
        .renderRoot;
      const scroller = renderRoot?.querySelector<HTMLElement>(".items");
      if (scroller) scroller.scrollTop = scroller.scrollHeight;
    };
    addMessage("flex-end");
    const buttonFor = (label: string) =>
      [...(inverted.closest(".x-example")?.querySelectorAll("winui-button") ?? [])].find(
        (candidate) => candidate.textContent?.trim() === label,
      );
    buttonFor("Send Message")?.addEventListener("click", () => addMessage("flex-end"));
    buttonFor("Receive Message")?.addEventListener("click", () => addMessage("flex-start"));
  }

  /* DragDropListView/DragDropListView2: drag reorders within a list -- the component's
     own handlers -- and moves between lists (ListViewPage.xaml:188-224, ListViewPage.xaml.cs:
     128-175). Both lists share the ContactListViewTemplate, so the binder moves the row
     element itself: it tracks the dragstart element, accepts the drag on the other list,
     and inserts at the drop position. */
  const dragLists = [names.get("DragDropListView"), names.get("DragDropListView2")].filter(
    (list): list is HTMLElement => list?.tagName === "WINUI-LIST-VIEW",
  );
  if (dragLists.length === 2) {
    let dragged: HTMLElement | undefined;
    for (const list of dragLists) {
      list.addEventListener("dragstart", (event) => {
        dragged = (event.target as HTMLElement).closest("winui-list-view-item") ?? undefined;
        const data = (event as DragEvent).dataTransfer;
        if (data && dragged) {
          data.effectAllowed = "move";
          data.setData("text/plain", dragged.textContent ?? "");
        }
      });
      list.addEventListener("dragover", (event) => {
        if (!dragged) return;
        event.preventDefault();
        const data = (event as DragEvent).dataTransfer;
        if (data) data.dropEffect = "move";
      });
      list.addEventListener("drop", (event) => {
        if (!dragged) return;
        // Same-list reordering belongs to the component's own handlers.
        if (list.contains(dragged)) return;
        event.preventDefault();
        const target = (event.target as HTMLElement).closest("winui-list-view-item");
        if (target && target.parentElement === list) target.before(dragged);
        else list.append(dragged);
        dragged = undefined;
      });
      list.addEventListener("dragend", () => {
        dragged = undefined;
      });
    }
  }

  /* ContextMenuList: the item template's ContextFlyout offers a Delete item that removes
     that entry (ListViewPage.xaml:425-448, ListViewPage.xaml.cs:338-346). The dump loses
     the template's flyout, so the binder builds the menu, tracks the right-clicked row and
     light-dismisses on a click outside it, the way the gallery's menu does. */
  const contextList = names.get("ContextMenuList");
  if (contextList && contextList.tagName === "WINUI-LIST-VIEW") {
    const flyout = document.createElement("winui-menu-flyout");
    const deleteItem = document.createElement("winui-menu-flyout-item");
    deleteItem.textContent = "Delete";
    flyout.append(deleteItem);
    flyout.hidden = true;
    let anchored: HTMLElement | undefined;
    const close = () => {
      hideFlyout(flyout);
      document.removeEventListener("pointerdown", dismiss, true);
    };
    const dismiss = (event: Event) => {
      // The menu's own commands keep the flyout open long enough to invoke.
      if (flyout.contains(event.target as Node)) return;
      close();
    };
    contextList.addEventListener("contextmenu", (event) => {
      const item = (event.target as HTMLElement).closest("winui-list-view-item");
      if (!item) return;
      event.preventDefault();
      anchored = item as HTMLElement;
      if (!flyout.isConnected) document.body.append(flyout);
      void showFlyout(flyout, anchored);
      document.addEventListener("pointerdown", dismiss, true);
    });
    deleteItem.addEventListener("invoke", () => {
      anchored?.remove();
      close();
    });
  }

  /* SavePositionButton_Click stores the item at the top of the viewport plus its pixel
     offset -- ListViewPersistenceHelper's contract (ListViewPage.xaml.cs:352-380) -- and
     enables the restore button; restoring scrolls the list back to that item at the same
     offset. The helper's implementation is not in the checkout; the page's comments define
     the behavior the binder reproduces. */
  const restoreList = names.get("RestoreScrollListView");
  const saveButton = names.get("SavePositionButton") as
    (HTMLElement & { disabled: boolean }) | undefined;
  const restoreButton = names.get("RestorePositionButton") as
    (HTMLElement & { disabled: boolean }) | undefined;
  if (restoreList && restoreList.tagName === "WINUI-LIST-VIEW" && saveButton && restoreButton) {
    restoreButton.disabled = true;
    let saved: { key: string; offset: number } | null = null;
    const scrollerOf = () =>
      (
        restoreList as unknown as HTMLElement & { renderRoot: ShadowRoot }
      ).renderRoot.querySelector<HTMLElement>(".items");
    saveButton.addEventListener("click", () => {
      const scroller = scrollerOf();
      const rows = [...restoreList.querySelectorAll<HTMLElement>("winui-list-view-item")];
      if (!scroller || !rows.length) return;
      const top = scroller.getBoundingClientRect().top;
      // The item at the top of the viewport, plus how far it sits past the top edge.
      const item =
        rows.find((row) => row.getBoundingClientRect().bottom > top) ?? rows[rows.length - 1];
      saved = {
        key: item.textContent ?? "",
        offset: item.getBoundingClientRect().top - top,
      };
      restoreButton.disabled = false;
    });
    restoreButton.addEventListener("click", () => {
      const scroller = scrollerOf();
      if (!scroller || !saved) return;
      const rows = [...restoreList.querySelectorAll<HTMLElement>("winui-list-view-item")];
      const item = rows.find((row) => (row.textContent ?? "") === saved!.key);
      if (!item) return;
      const delta = item.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
      scroller.scrollTop += delta - saved.offset;
    });
  }

  /* ScrollIntoViewButton_Click scrolls the list to the NumberBox's index with the
     Alignment combo's choice -- Leading to the start edge, Default centred
     (ListViewPage.xaml.cs:382-396). The button carries no x:Name, so its content locates
     it inside the list's own example. */
  const scrollList = names.get("ScrollIntoViewListView") as
    | (HTMLElement & { scrollItemIntoView?: (index: number, alignment?: string) => void })
    | undefined;
  if (scrollList) {
    const numberBox = names.get("ScrollIndexNumberBox") as
      (HTMLElement & { value?: number }) | undefined;
    const alignmentCombo = names.get("ScrollAlignmentComboBox") as
      (HTMLElement & { selectedIndex?: number }) | undefined;
    const button = [
      ...(scrollList.closest(".x-example")?.querySelectorAll("winui-button") ?? []),
    ].find((candidate) => candidate.textContent?.trim() === "Scroll into view");
    button?.addEventListener("click", () => {
      const index = Math.trunc(Number(numberBox?.value ?? -1));
      const alignment = (alignmentCombo?.selectedIndex ?? 0) === 1 ? "leading" : "default";
      scrollList.scrollItemIntoView?.(index, alignment);
    });
  }
}
