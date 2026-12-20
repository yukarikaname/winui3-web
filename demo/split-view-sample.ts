import { symbols } from "../src/internal/symbols.js";

// SplitViewPage.xaml.cs:14-19 -- the pane's four nav links. The Symbol enum numbers come
// from Microsoft's Symbol table (src/internal/symbols.ts, generated from icon.cpp): People
// 0xe125, Globe 0xe12b, Message 0xe15f, Mail 0xe119.
const NAV_LINKS = [
  { Label: "People", Symbol: 0xe125 },
  { Label: "Globe", Symbol: 0xe12b },
  { Label: "Message", Symbol: 0xe15f },
  { Label: "Mail", Symbol: 0xe119 },
];

/* The pane's ListView: NavLinkItemLayoutStates swaps the item template when the Placement
   toggle moves the pane -- the icon leads on the left, trails on the right (SplitViewPage.xaml:
   8-50) -- and NavLinksList_ItemClick writes "<Label> Page" into the content TextBlock
   (SplitViewPage.xaml.cs:38-46). The dump keeps neither the items nor the templates. */
function bindNavLinks(names: Map<string, HTMLElement>) {
  const list = names.get("NavLinksList");
  if (!list || list.tagName !== "WINUI-LIST-VIEW") return;
  const content = names.get("content");
  const placement = names
    .get("splitView")
    ?.closest(".x-example")
    ?.querySelector('winui-toggle-switch[header="Placement"]');

  const populate = () => {
    /* The toggled handler runs before Lit reflects the new checked state to the attribute,
       so the property is the fresh read. */
    const right = Boolean((placement as (HTMLElement & { checked?: boolean }) | null)?.checked);
    list.replaceChildren(
      ...NAV_LINKS.map((link) => {
        const item = document.createElement("winui-list-view-item");
        item.setAttribute("value", link.Label);
        const grid = document.createElement("div");
        Object.assign(grid.style, {
          display: "grid",
          gridTemplateColumns: right ? "minmax(0,1fr) auto" : "auto minmax(0,1fr)",
          alignItems: "center",
          margin: right ? "0 2px 0 0" : "2px 0 0 0",
        });
        // The template's Grid carries the link's name as its automation name.
        grid.setAttribute("aria-label", link.Label);
        const glyph = document.createElement("span");
        glyph.className = "x-glyph";
        glyph.textContent = symbols[link.Symbol] ?? "";
        glyph.setAttribute("aria-hidden", "true");
        const label = document.createElement("span");
        label.textContent = link.Label;
        Object.assign(label.style, right ? { margin: "0 24px 0 0" } : { margin: "24px 0 0 0" });
        grid.append(right ? label : glyph, right ? glyph : label);
        item.append(grid);
        return item;
      }),
    );
  };
  populate();
  placement?.addEventListener("toggled", populate);

  list.addEventListener("item-click", (event) => {
    const index = (event as CustomEvent).detail?.index ?? -1;
    const link = NAV_LINKS[index];
    if (content && link) content.textContent = `${link.Label} Page`;
  });
}

// SplitViewPage.xaml binds IsPaneOpen to togglePaneButton.IsChecked TwoWay through
// nullableBooleanToBooleanConverter, and the binder does not port converters, so the link is
// made here instead: the button's toggled event drives the pane, starting from the button's
// initial IsChecked="True". The sample closes the pane only through the button, so the TwoWay
// hop back to the button is not needed.
export function bindSplitViewSample(names: Map<string, HTMLElement>) {
  bindNavLinks(names);
  const button = names.get("togglePaneButton") as (HTMLElement & { checked?: boolean }) | undefined;
  const split = names.get("splitView");
  if (!button || !split) return;
  const apply = () => split.toggleAttribute("pane-open", Boolean(button.checked));
  button.addEventListener("toggled", apply);
  button.addEventListener("change", apply);
  apply();

  /* The pane lengths bind OneWay from the two sliders; a loaded runner can run the bindings
     before the sliders have settled on their dumped values, and a skipped OneWay binding
     never re-runs on its own. Once each slider's property has caught up with its attribute,
     nudge it once -- the way the ComboBox page's refresh does. */
  const settle = (name: string, tries: number) => {
    const slider = names.get(name) as (HTMLElement & { value?: unknown }) | undefined;
    if (!slider) return;
    const attribute = Number(slider.getAttribute("value") ?? Number.NaN);
    if (slider.value !== attribute && tries > 0) {
      setTimeout(() => settle(name, tries - 1), 30);
      return;
    }
    slider.dispatchEvent(new Event("change", { bubbles: true }));
  };
  settle("openPaneLengthSlider", 20);
  settle("compactPaneLengthSlider", 20);
}
