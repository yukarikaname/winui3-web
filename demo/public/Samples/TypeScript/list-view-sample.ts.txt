import { assetUrl } from "./base.js";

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
      if (!grouped || grouped.dataset.contactsLoaded) return;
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
}
