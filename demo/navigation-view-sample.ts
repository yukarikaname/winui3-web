import type { WinUINavigationView } from "../src/navigation-view/navigation-view.js";
import { navigationCategories } from "./navigation-view-data.generated.js";

type NavigationHost = HTMLElement & { paneTitle: string };
type TextHost = HTMLElement & { value: string };
type PageRenderer = (name: string) => HTMLElement | null;
type Category = (typeof navigationCategories)[number];

function categoryElement(category: Category): HTMLElement {
  if (category.Kind === "Separator") {
    return document.createElement("winui-navigation-item-separator");
  }
  if (category.Kind === "Header") {
    const header = document.createElement("winui-navigation-header");
    header.textContent = category.Name;
    return header;
  }
  const item = document.createElement("winui-navigation-item");
  item.setAttribute("value", category.Name);
  item.setAttribute("icon", category.Glyph);
  item.setAttribute("title", category.Tooltip);
  item.textContent = category.Name;
  return item;
}

/** NavigationViewPage.xaml.cs: menu templates, initial selections and Frame navigation. */
export function bindNavigationViewSample(
  names: Map<string, HTMLElement>,
  renderPage: PageRenderer,
) {
  const view = names.get("nvSample") as NavigationHost | undefined;
  const text = names.get("paneText") as TextHost | undefined;
  if (view?.tagName === "WINUI-NAVIGATION-VIEW" && text) {
    const sync = () => {
      view.paneTitle = text.value;
    };
    sync();
    text.addEventListener("input", sync);
    text.addEventListener("change", sync);
  }

  const bound = names.get("nvSample4") as WinUINavigationView | undefined;
  if (bound) bound.append(...navigationCategories.map(categoryElement));

  const samples = [
    ["nvSample", "contentFrame", false],
    ["nvSample2", "contentFrame2", true],
    ["nvSample4", "contentFrame4", false],
    ["nvSample5", "contentFrame5", true],
    ["nvSample6", "contentFrame6", true],
    ["nvSample7", "contentFrame7", true],
    ["nvSample8", "contentFrame8", true],
    ["nvSample9", "contentFrame9", true],
  ] as const;
  for (const [name, frameName, selectFirst] of samples) {
    const navigation = names.get(name) as WinUINavigationView | undefined;
    const frame = names.get(frameName);
    if (!navigation || !frame) continue;
    const category = name === "nvSample4";
    const titled = name === "nvSample" || category;
    const navigate = (value: string) => {
      const item = [...navigation.querySelectorAll<HTMLElement>("winui-navigation-item")].find(
        (candidate) => candidate.getAttribute("value") === value,
      );
      const settings = value === "settings";
      const page =
        category && !settings ? "SamplePage1" : settings ? "SampleSettingsPage" : item?.dataset.tag;
      if (!page) return;
      if (titled && !settings) navigation.header = `Sample Page ${value.slice(-1)}`;
      const content = renderPage(page);
      if (content) frame.replaceChildren(content);
    };
    navigation.addEventListener("selection-change", (event) => {
      navigate((event as CustomEvent<string>).detail);
    });
    if (category) {
      navigation.selected = "Category 1";
      navigate("Category 1");
    } else if (selectFirst) {
      const first = navigation.menuItems[0];
      const value = first?.getAttribute("value") ?? "";
      if (first && value) {
        navigation.selected = value;
        navigate(value);
      }
    }
  }
}
