// Demo wiring: the Gallery's catalogue drives the pages, and the motion is the motion the app
// itself declares -- content enters from 24px below over 400ms while it fades in over 200ms
// (HomePage.xaml's ShowTransitions), and a page change uses the same entrance as a navigation
// transition.
import { animate, entrance } from "../src/motion/motion.js";
import { iconMarkup } from "../src/internal/icons.js";
import { assetUrl } from "./base.js";
import { setGalleryTheme } from "./theme.js";
import {
  addToRecent,
  card,
  favourites,
  itemPage,
  listPage,
  recentlyVisited,
  searchPage,
  settingsPage,
  wire,
  type CatalogueGroup,
  type CatalogueItem,
} from "./pages.js";
import type { WinUIAutoSuggestBox } from "../src/auto-suggest-box/auto-suggest-box.js";

const root = document.documentElement;
const params = new URLSearchParams(location.search);
// ?w= / ?h= / ?theme= are applied by the inline script in index.html so the window is already
// at its final size and theme when the first frame is painted.

const main = document.querySelector("main.page") as HTMLElement;
const nav = document.querySelector("winui-navigation-view")!;
const home = document.getElementById("page-home") as HTMLElement;
const recentSection = document.getElementById("recent") as HTMLElement;
const favoritesSection = document.getElementById("favorites") as HTMLElement;

let catalogue: CatalogueGroup[] = [];
let current: HTMLElement = home;

function themeValue(): string {
  const chosen = root.dataset.theme;
  return chosen === "dark" ? "Dark" : chosen === "light" ? "Light" : "Default";
}

function setTheme(value: string) {
  setGalleryTheme(value as "Default" | "Light" | "Dark");
}

/* PaneDisplayMode: Left keeps the 48px rail, Top turns it into a 48px strip above the page. */
const PANE_KEY = "winui-gallery:pane";

function paneValue(): string {
  return localStorage.getItem(PANE_KEY) === "Top" ? "Top" : "Left";
}

function setPane(value: string) {
  localStorage.setItem(PANE_KEY, value);
  const shell = document.querySelector(".shell") as HTMLElement;
  if (value === "Top") {
    nav.setAttribute("pane-display-mode", "top");
    shell.dataset.pane = "top";
  } else {
    /* syncNavMode chooses a concrete mode from the Gallery window, including ?w/?h. */
    nav.setAttribute("pane-display-mode", "leftcompact");
    delete shell.dataset.pane;
  }
}

function openItem(item: CatalogueItem) {
  // navigate records the visit (MainWindow.xaml.cs:202) on the "item:<id>" arrival.
  navigate("item:" + item.id, () => itemPage(item));
}

function build(value: string): HTMLElement | null {
  if (value === "settings") return settingsPage(themeValue, setTheme, paneValue, setPane);
  if (value.startsWith("search:")) return searchPage(value.slice("search:".length), catalogue);
  if (value === "all")
    return listPage(
      "all",
      "All",
      catalogue.flatMap((group) => group.items),
    );
  const item = catalogue.flatMap((group) => group.items).find((entry) => entry.id === value);
  if (item) return itemPage(item);
  const group = catalogue.find((entry) => entry.id === value);
  return group ? listPage(group.id, group.title, group.items) : null;
}

/* The glyphs MainWindow.xaml names: Symbol Home, E8F1, EB3C, E776, E8A9 and Setting. */
/* The names MainWindow.xaml's glyphs carry in the generated Segoe manifest. */
const NAV_ICONS: Record<string, string> = {
  home: "Home",
  FundamentalsItem: "Library",
  DesignItem: "Design",
  AccessibilityItem: "EaseOfAccess",
  all: "ViewAll",
  settings: "Setting",
};

/**
 * The pane is data-driven, as MainWindow.xaml.cs builds it: Home, the three special groups
 * (Fundamentals, Design, Accessibility) with their pages as children, a "Controls" header, All,
 * and Settings pinned to the footer.
 *
 * MainWindow.xaml.cs also defines AddNavigationMenuItems(), which would add the fifteen data
 * groups, but never calls it -- so the running gallery shows these six entries, and so does this.
 */
function navigationItem(
  parent: Element,
  value: string,
  label: string,
  icon = "",
  children: CatalogueItem[] = [],
) {
  const item = document.createElement("winui-navigation-item");
  item.setAttribute("value", value);
  if (icon) {
    // The pane's glyphs are in the library's built-in Segoe table; only the title bar's
    // Chrome* icons, which are not, need the generated set (and its manifest fetch).
    item.setAttribute("icon", icon);
  }
  if (children.length) item.setAttribute("expandable", "");
  if (value === "settings") item.setAttribute("footer", "");
  item.textContent = label;
  for (const child of children) {
    const node = document.createElement("winui-navigation-item");
    node.setAttribute("value", child.id);
    node.setAttribute("slot", "children");
    node.textContent = child.title;
    item.append(node);
  }
  parent.append(item);
}

function buildNavigation() {
  navigationItem(nav, "home", "Home", NAV_ICONS.home);
  for (const group of catalogue) {
    if (!group.section) continue;
    navigationItem(nav, group.id, group.title, NAV_ICONS[group.id] ?? "", group.items);
  }
  const header = document.createElement("winui-navigation-header");
  header.textContent = "Controls";
  nav.append(header);
  navigationItem(nav, "all", "All", NAV_ICONS.all);
  navigationItem(nav, "settings", "Settings", NAV_ICONS.settings);
}

/* TitleBar.BackRequested: the frame keeps a back stack, so the button appears while it can. */
const history: string[] = [];
let currentValue = "home";

function syncBack() {
  const titleBar = document.querySelector("winui-title-bar");
  titleBar?.toggleAttribute("has-back", history.length > 0);
}

function goBack() {
  const previous = history.pop();
  if (previous) navigate(previous, undefined, true);
  syncBack();
}

function navigate(value: string, make?: () => HTMLElement, back = false) {
  let target = main.querySelector<HTMLElement>('[data-page="' + value + '"]');
  if (!target) {
    target = make ? make() : build(value);
    if (target) main.append(target);
  }
  if (!target || target === current) return;
  // MainWindow.xaml.cs:202 records every arrival at an item page at the head of the
  // visit history. The card and search routes come through openItem's "item:<id>";
  // a deep link carries the bare catalogue id. Going back is not a new visit.
  if (!back) {
    const id = value.startsWith("item:")
      ? value.slice("item:".length)
      : catalogue.flatMap((group) => group.items).find((entry) => entry.id === value)?.id;
    if (id) addToRecent(id);
  }
  if (!back && currentValue !== value) history.push(currentValue);
  currentValue = value;
  syncBack();

  const leaving = animate(current, [{ opacity: 1 }, { opacity: 0 }], {
    duration: 100,
    easing: "accelerate",
  });
  const swap = () => {
    current.hidden = true;
    target.hidden = false;
    current = target;
    main.scrollTop = 0;
    // The page may carry the fade-out of an earlier visit, which holds opacity at 0.
    for (const animation of target.getAnimations()) animation.cancel();
    entrance(target, { distance: 24, duration: 400, fade: 200 });
  };
  if (leaving) leaving.finished.then(swap, swap);
  else swap();
}

wire(navigate, openItem);

/* HyperlinkButtonPage.xaml.cs navigates through App.MainWindow; the router is private to
   this module, so sample pages request navigation through this event. */
document.addEventListener("navigate-to", (event) => {
  const value = (event as CustomEvent<string>).detail;
  if (value) navigate(value);
});

document.querySelector("main.page")?.addEventListener("pointerdown", () => {
  if (nav.open && navMode !== "expanded") closePane();
});

nav.addEventListener("selection-change", (event) =>
  navigate((event as CustomEvent<string>).detail),
);

// SplitView changes the pane width; the grid column follows, so the content moves with the
// layout instead of a second transform animation. Compact is CompactOverlay: opening overlays.
const COMPACT_PANE = 48;
const MINIMAL_THRESHOLD = 641; // NavigationView CompactModeThresholdWidth
const EXPANDED_THRESHOLD = 1008; // NavigationView ExpandedModeThresholdWidth
type NavMode = "minimal" | "compact" | "expanded";
let navMode: NavMode | null = null;

function syncColumn() {
  const shell = document.querySelector(".shell") as HTMLElement;
  // Expanded keeps the pane in flow, so the grid's auto column follows the pane's own width
  // transition; the overlay modes reserve their fixed strip instead.
  const open = nav.hasAttribute("open");
  const column =
    navMode === "expanded"
      ? open
        ? "320px"
        : COMPACT_PANE + "px"
      : navMode === "compact"
        ? COMPACT_PANE + "px"
        : "0px";
  shell.style.setProperty("--nav-column", column);
}

function syncNavMode() {
  const window_ = document.querySelector(".window") as HTMLElement;
  const width = window_.clientWidth;
  const mode: NavMode =
    width < MINIMAL_THRESHOLD ? "minimal" : width < EXPANDED_THRESHOLD ? "compact" : "expanded";
  if (mode !== navMode) {
    navMode = mode;
    window_.dataset.navMode = mode;
    if (paneValue() === "Left") {
      nav.paneDisplayMode =
        mode === "expanded" ? "Left" : mode === "compact" ? "LeftCompact" : "LeftMinimal";
      if (mode === "compact") nav.open = false;
    }
  }
  syncColumn();
}

function openPane() {
  nav.open = true;
  syncColumn();
}

function closePane() {
  nav.open = false;
  syncColumn();
}

document.querySelector("winui-title-bar")?.addEventListener("back", goBack);

document.querySelector("winui-title-bar")?.addEventListener("pane-toggle", () => {
  if (nav.open) closePane();
  else openPane();
});

// A group asked for the pane: open it, then expand the group.

/**
 * MainWindow's AutoSuggestBox: every word must appear in the title or a tag, then the exact
 * prefix matches sort first. The results page also matches subtitles, as SearchResultsPage does.
 */
function suggest(query: string): CatalogueItem[] {
  const tokens = query.toLowerCase().split(" ").filter(Boolean);
  const every = catalogue.flatMap((group) => group.items);
  return every
    .filter((item) =>
      tokens.every(
        (token) =>
          item.title.toLowerCase().includes(token) ||
          item.tags.some((tag) => tag.toLowerCase().includes(token)),
      ),
    )
    .sort((left, right) => {
      const start = (item: CatalogueItem) =>
        item.title.toLowerCase().startsWith(query.toLowerCase()) ? 0 : 1;
      return start(left) - start(right) || left.title.localeCompare(right.title);
    });
}

function wireSearch() {
  const box = document.getElementById("search") as WinUIAutoSuggestBox | null;
  if (!box) return;
  // MainWindow.xaml:51 sets QueryIcon="Find" on controlsSearchBox, which is the only reason the
  // field shows its query button.
  box.setAttribute("query-icon", "Find");
  let matches: CatalogueItem[] = [];
  box.addEventListener("text-change", (event) => {
    const query = (event as CustomEvent<string>).detail.trim();
    matches = query ? suggest(query) : [];
    box.suggestions = query
      ? matches.map((item) => item.title).join("\n") || "No results found"
      : "";
  });
  // OnControlsSearchBoxQuerySubmitted: a chosen sample navigates to it; typed text searches.
  // The chosen suggestion stays in the field: AutoSuggestBox writes it through UpdateTextOnSelect
  // (AutoSuggestBox_Partial.cpp) and MainWindow never clears controlsSearchBox.
  box.addEventListener("suggestion-select", (event) => {
    const title = (event as CustomEvent<string>).detail;
    const item = matches.find((entry) => entry.title === title);
    if (item) openItem(item);
  });
  box.addEventListener("query-submit", (event) => {
    const query = (event as CustomEvent<string>).detail.trim();
    if (!query) return;
    navigate("search:" + query, () => searchPage(query, catalogue));
  });
}

/** The Favorites switch lists what PageHeader's star has stored; empty shows the panel. */
function renderFavourites() {
  const every = catalogue.flatMap((group) => group.items);
  const saved = favourites()
    .map((id) => every.find((item) => item.id === id))
    .filter(Boolean) as CatalogueItem[];
  const list = favoritesSection.querySelector(".grid") as HTMLElement;
  const empty = favoritesSection.querySelector(".empty") as HTMLElement;
  list.replaceChildren(...saved.map(card));
  list.hidden = saved.length === 0;
  empty.hidden = saved.length > 0;
}

document.addEventListener("favorites-change", renderFavourites);

/** The Recent switch lists the persisted visit history (MainWindow.xaml.cs:202);
    an empty history hides the section, the way HomePage.xaml's NoRecent state does. */
function renderRecents() {
  const row = document.getElementById("recent-row") as HTMLElement | null;
  if (!row) return;
  const section = row.closest(".section") as HTMLElement | null;
  const every = catalogue.flatMap((group) => group.items);
  const recent = recentlyVisited()
    .map((id) => every.find((item) => item.id === id))
    .filter(Boolean) as CatalogueItem[];
  if (section) section.hidden = recent.length === 0;
  if (!recent.length) return;
  row.replaceChildren(...recent.map(card));
  wireScroller(row);
}

document.addEventListener("recents-change", renderRecents);

// MainWindow.xaml binds Ctrl+F to the search box.
document.addEventListener("keydown", (event) => {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "f") {
    event.preventDefault();
    const box = document.getElementById("search") as
      (HTMLElement & { shadowRoot: ShadowRoot }) | null;
    (box?.shadowRoot.querySelector("input") as HTMLInputElement | null)?.focus();
  }
});

document.querySelector("winui-selector-bar")?.addEventListener("selection-change", (event) => {
  const favorites = (event as CustomEvent<string>).detail === "Favorites";
  const show = favorites ? favoritesSection : recentSection;
  const hide = favorites ? recentSection : favoritesSection;
  const leaving = animate(hide, [{ opacity: 1 }, { opacity: 0 }], {
    duration: 100,
    easing: "accelerate",
  });
  const swap = () => {
    hide.hidden = true;
    show.hidden = false;
    entrance(show, { distance: 8, duration: 300, fade: 200 });
  };
  if (leaving) leaving.finished.then(swap, swap);
  else swap();
});

/**
 * HorizontalScrollContainer.xaml puts two 16x38 buttons over its scroller and shows each one
 * only while there is something to scroll to. The FlipViewNextPreviousButton background it uses
 * is an alias the flattened palette does not carry, so the buttons take the subtle fill and say
 * so here.
 */
function wireScroller(row: HTMLElement) {
  const wrap = document.createElement("div");
  wrap.className = "recent-scroller";
  row.replaceWith(wrap);
  wrap.append(row);

  const button = (side: string, icon: string) => {
    const element = document.createElement("button");
    element.className = "scroll-button " + side;
    element.setAttribute("aria-label", side === "back" ? "Scroll left" : "Scroll right");
    element.innerHTML = iconMarkup(icon);
    return element;
  };
  const back = button("back", "ChevronLeft");
  const forward = button("forward", "ChevronRight");
  wrap.append(back, forward);

  const sync = () => {
    back.hidden = row.scrollLeft <= 1;
    forward.hidden = row.scrollLeft + row.clientWidth >= row.scrollWidth - 1;
  };
  back.addEventListener("click", () =>
    row.scrollBy({ left: -row.clientWidth * 0.8, behavior: "smooth" }),
  );
  forward.addEventListener("click", () =>
    row.scrollBy({ left: row.clientWidth * 0.8, behavior: "smooth" }),
  );
  row.addEventListener("scroll", sync);
  new ResizeObserver(sync).observe(row);
  sync();
}

async function start() {
  // The title bar's icon is a custom attribute, which the HTML build cannot rebase.
  const titleBar = document.querySelector("winui-title-bar");
  titleBar?.setAttribute("app-icon", assetUrl("assets/GalleryIcon.ico"));

  const response = await fetch(assetUrl("controls.json"));
  catalogue = (await response.json()).groups;
  setPane(paneValue());
  buildNavigation();
  wireSearch();
  nav.selected = "home";
  syncNavMode();
  window.addEventListener("resize", syncNavMode);
  new ResizeObserver(syncNavMode).observe(document.querySelector(".window") as Element);
  // The pane's open attribute can land a frame after the mode does; the column follows it.
  new MutationObserver(syncColumn).observe(nav, { attributes: true, attributeFilter: ["open"] });

  const every = catalogue.flatMap((group) => group.items);
  // HomePage.xaml puts the visited samples in a single horizontally scrolling row and lists
  // the recently added or updated ones in a wrapped grid under it.
  renderRecents();
  const fresh = every.filter((item) => item.isNew);
  const added = document.getElementById("recent-new") as HTMLElement;
  added.replaceChildren(...fresh.map(card));
  renderFavourites();

  // The home page is a page arrival: one entrance for the content, as NavigationThemeTransition
  // does. The tiles and cards do not animate separately -- HomePageHeader declares no implicit
  // animation and the GridView's own EntranceThemeTransition only runs for items added later.
  entrance(home, { distance: 24, duration: 400, fade: 200 });

  // ?page=<catalogue id, group, settings, all or search:query> opens that page directly.
  const page = params.get("page");
  if (page && page !== "home") navigate(page);
}

start();
