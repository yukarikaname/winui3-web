/* TabViewPage.xaml.cs: every TabView that shows its add button carries the same
   handler -- TabView_AddButtonClick (:51-54) appends CreateNewTab(TabItems.Count)
   (:61-85), a "Document N" tab with the Document symbol whose content rotates
   through SamplePage1/2/3 -- and TabView_TabCloseRequested (:56-59) removes the
   closed tab. The component raises both events for the page to handle; the dump
   carries the tab views but no handler. The ItemsSource example's add button
   appends to a bound collection (:130-134) the demo does not carry, so it stays
   unwired; the tabs' context flyout (TabViewContextMenu_Opening :275-283) is
   populated by a gallery helper the demo does not port either. */
import { symbols } from "../src/internal/symbols.js";

const DOCUMENT = symbols[0xe130]; // Symbol.Document -- the icon CreateNewTab sets.

export function bindTabViewSample(
  root: HTMLElement,
  names: Map<string, HTMLElement>,
  renderPage: (name: string) => HTMLElement | null,
) {
  const itemsSource = names.get("TabViewItemsSourceSample");
  for (const tabView of root.querySelectorAll<HTMLElement>("winui-tab-view")) {
    if (tabView !== itemsSource) {
      tabView.addEventListener("add-tab-button-click", () => {
        const index = tabView.querySelectorAll(":scope > winui-tab-view-item").length;
        const item = document.createElement("winui-tab-view-item");
        item.setAttribute("heading", `Document ${index}`);
        item.setAttribute("icon", DOCUMENT);
        const content = renderPage(`SamplePage${(index % 3) + 1}`);
        if (content) item.append(content);
        tabView.append(item);
      });
    }
    /* :56-59 removes the tab the close button asked about. */
    tabView.addEventListener("tab-close-requested", (event) => {
      (event as CustomEvent).detail?.tab?.remove();
    });
  }
}
