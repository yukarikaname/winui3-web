// The Gallery's pages, built as DOM from its own catalogue.
//
// Every layout here quotes a page from the gallery: AllControlsPage.xaml (header at 36,24 and a
// GridView padded 24,16,24,36), ItemPage.xaml (content padded 36,0,36,36 with the description at
// 0,4,24,0), SettingsPage.xaml (section headers and SettingsCards) and SearchResultsPage.xaml
// (the filter bar, the results grid, and the no-results panel verbatim).

import { iconMarkup } from "../src/internal/icons.js";
import { renderSample, type XbfFile } from "./sample.js";
import { assetUrl } from "./base.js";
import { setGalleryTheme } from "./theme.js";

export interface DocLink {
  Title: string;
  Uri: string;
}

export interface CatalogueItem {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  image: string | null;
  tags: string[];
  apiNamespace: string;
  baseClasses: string[];
  docs: DocLink[];
  isExperimental: boolean;
  isNew: boolean;
  /** <UniqueId>/<PageType>, from the checkout's Samples tree. */
  samplePage: string;
  /** Path of the control's theme file under microsoft-ui-xaml/controls/dev. */
  controlSource: string;
}

export interface CatalogueGroup {
  id: string;
  title: string;
  section: boolean;
  items: CatalogueItem[];
}

export type Navigate = (value: string) => void;

/* PageHeader.xaml.cs keeps favorites per item; the ids are all the store needs to keep. */
const FAVOURITES_KEY = "winui-gallery:favorites";

export function favourites(): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem(FAVOURITES_KEY) ?? "[]");
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

export function toggleFavourite(id: string): boolean {
  const list = favourites();
  const index = list.indexOf(id);
  if (index >= 0) list.splice(index, 1);
  else list.push(id);
  localStorage.setItem(FAVOURITES_KEY, JSON.stringify(list));
  document.dispatchEvent(new CustomEvent("favorites-change"));
  return index < 0;
}

export function clearFavourites() {
  localStorage.removeItem(FAVOURITES_KEY);
  document.dispatchEvent(new CustomEvent("favorites-change"));
}

/* MainWindow.xaml.cs:202 records each visited sample at the head of a list capped by
   SettingsHelper.MaxRecentlyVisitedSamples (7); HomePage.xaml.cs:34-38 shows that
   history in the home page's "Recently visited" row and hides the section when the
   list is empty -- the demo used to carry a fixed placeholder list instead. */
const RECENT_KEY = "winui-gallery:recent";
const MAX_RECENT = 7;

export function recentlyVisited(): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]");
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
}

export function addToRecent(id: string): void {
  const list = recentlyVisited().filter((x) => x !== id);
  list.unshift(id);
  /* The navigate hook calls this on every arrival at an item page, so a throwing
     write -- private browsing, a full storage quota -- would break the navigation
     itself. The visit simply goes unremembered; the page still opens. */
  try {
    localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, MAX_RECENT)));
  } catch {
    /* storage unavailable -- the row keeps whatever it had */
  }
  document.dispatchEvent(new CustomEvent("recents-change"));
}

export function clearRecents(): void {
  localStorage.removeItem(RECENT_KEY);
  document.dispatchEvent(new CustomEvent("recents-change"));
}

let onOpen: (item: CatalogueItem) => void = () => {};
let onNavigate: Navigate = () => {};

export function wire(navigate: Navigate, open: (item: CatalogueItem) => void) {
  onNavigate = navigate;
  onOpen = open;
}

export function card(item: CatalogueItem): HTMLElement {
  const article = document.createElement("article");
  article.className = "sample";
  article.tabIndex = 0;
  if (item.image) {
    const image = document.createElement("img");
    image.src = assetUrl(item.image);
    image.alt = "";
    // Sample cards are below the fold and numerous; the browser should fetch them as needed.
    image.loading = "lazy";
    image.decoding = "async";
    article.append(image);
  } else {
    const blank = document.createElement("span");
    blank.className = "sample-blank";
    article.append(blank);
  }
  const text = document.createElement("div");
  text.className = "text";
  const title = document.createElement("strong");
  title.textContent = item.title;
  const subtitle = document.createElement("span");
  subtitle.textContent = item.subtitle;
  text.append(title, subtitle);
  article.append(text);
  article.addEventListener("click", () => onOpen(item));
  return article;
}

export function grid(items: CatalogueItem[]): HTMLElement {
  const wrapper = document.createElement("div");
  wrapper.className = "grid";
  for (const item of items) wrapper.append(card(item));
  return wrapper;
}

export function header(title: string, subtitle = ""): HTMLElement {
  const head = document.createElement("header");
  head.className = "page-header";
  const heading = document.createElement("h1");
  heading.textContent = title;
  head.append(heading);
  if (subtitle) {
    const body = document.createElement("p");
    body.className = "page-subtitle";
    body.textContent = subtitle;
    head.append(body);
  }
  return head;
}

export function page(name: string): HTMLElement {
  const section = document.createElement("section");
  section.className = "page-view";
  section.dataset.page = name;
  section.hidden = true;
  return section;
}

export function listPage(name: string, title: string, items: CatalogueItem[]): HTMLElement {
  const section = page(name);
  const list = document.createElement("div");
  list.className = "list";
  list.append(grid(items));
  section.append(header(title), list);
  return section;
}

function iconButton(name: string, label: string, onClick: () => void): HTMLElement {
  const button = document.createElement("winui-button") as HTMLElement & { appearance: string };
  button.appearance = "subtle";
  button.classList.add("compact");
  button.setAttribute("aria-label", label);
  button.title = label;
  button.append(glyph(name));
  button.addEventListener("click", onClick);
  return button;
}

/** A Segoe glyph from the generated set; the Fluent span stays for brand icons. */
function glyph(name: string): HTMLElement {
  const icon = document.createElement("winui-icon");
  icon.setAttribute("name", name);
  icon.setAttribute("set", assetUrl("iconset"));
  icon.setAttribute("size", "16");
  return icon;
}

function iconSpan(name: string): HTMLElement {
  const span = document.createElement("span");
  span.className = "icon";
  span.innerHTML = iconMarkup(name);
  return span;
}

/** A button that opens a panel under itself, which is what FlyoutPresenter does. */
function withFlyout(button: HTMLElement, panel: HTMLElement, className = "flyout"): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = "flyout-anchor";
  panel.className = className;
  panel.hidden = true;
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    panel.hidden = !panel.hidden;
  });
  document.addEventListener("pointerdown", (event) => {
    if (!wrap.contains(event.target as Node)) panel.hidden = true;
  });
  wrap.append(button, panel);
  return wrap;
}

function caption(text: string): HTMLElement {
  const span = document.createElement("span");
  span.className = "caption";
  span.textContent = text;
  return span;
}

/** PageHeader's API details button: E946 in a subtle button, opening namespace + inheritance. */
function apiDetails(item: CatalogueItem): HTMLElement {
  const button = document.createElement("winui-button") as HTMLElement & { appearance: string };
  button.appearance = "subtle";
  button.setAttribute("aria-label", "API details");
  button.append(glyph("Info"));
  button.classList.add("compact");

  const panel = document.createElement("div");
  panel.className = "flyout-body";
  panel.append(caption("Namespace"));
  const ns = document.createElement("code");
  ns.textContent = item.apiNamespace;
  panel.append(ns);

  if (item.baseClasses.length) {
    const rule = document.createElement("hr");
    panel.append(rule, caption("Inheritance"));
    const chain = document.createElement("code");
    chain.textContent = item.baseClasses.join(" \u203a ");
    panel.append(chain);
  }
  return withFlyout(button, panel);
}

/** PageHeader's favorite ToggleButton: E735 when set, E734 when clear (PageHeader.xaml.cs). */
function favouriteButton(item: CatalogueItem): HTMLElement {
  const button = document.createElement("winui-button") as HTMLElement & { appearance: string };
  button.appearance = "subtle";
  button.classList.add("favorite-button", "compact");

  const paint = () => {
    const starred = favourites().includes(item.id);
    button.replaceChildren(glyph(starred ? "FavoriteStarFill" : "FavoriteStar"));
    button.setAttribute("aria-label", starred ? "Remove from favorites" : "Add to favorites");
    button.title = starred ? "Remove from favorites" : "Add to favorites";
    button.toggleAttribute("data-starred", starred);
  };
  paint();
  button.addEventListener("click", () => {
    toggleFavourite(item.id);
    paint();
  });
  return button;
}

/* ItemPage.xaml.cs: the two repositories the Source drop-down points at. */
const GALLERY_SAMPLES =
  "https://github.com/microsoft/WinUI-Gallery/tree/main/WinUIGallery/Samples/";
const CONTROL_SOURCES = "https://github.com/microsoft/microsoft-ui-xaml/tree/main/controls/dev";

/** PageHeader's Source DropDownButton: the control's source and the sample page. */
function sourceButton(item: CatalogueItem): HTMLElement | null {
  if (!item.samplePage && !item.controlSource) return null;

  const button = document.createElement("winui-button") as HTMLElement & { appearance: string };
  button.append(iconSpan("GitHub"));
  const label = document.createElement("span");
  label.textContent = "Source";
  button.append(label);

  const menu = document.createElement("winui-menu-flyout");
  if (item.controlSource) {
    const control = document.createElement("winui-menu-flyout-item");
    control.append(link(CONTROL_SOURCES + item.controlSource, item.title + " source"));
    menu.append(control);
    menu.append(document.createElement("winui-menu-flyout-separator"));
  }
  for (const [name, suffix] of [
    ["XAML", ".xaml"],
    ["C#", ".xaml.cs"],
  ] as const) {
    if (!item.samplePage) continue;
    const entry = document.createElement("winui-menu-flyout-item");
    entry.append(link(GALLERY_SAMPLES + item.samplePage + suffix, name));
    menu.append(entry);
  }
  return withFlyout(button, menu, "popup-position");
}

/** The Documentation DropDownButton: E8A5 and the page's doc links. */
function docsButton(item: CatalogueItem): HTMLElement {
  const button = document.createElement("winui-button") as HTMLElement & { appearance: string };
  button.append(glyph("Document"));
  const label = document.createElement("span");
  label.textContent = "Documentation";
  button.append(label);

  // PageHeader uses a DropDownButton, whose flyout is a MenuFlyout of links.
  const menu = document.createElement("winui-menu-flyout");
  for (const doc of item.docs) {
    const entry = document.createElement("winui-menu-flyout-item");
    const anchor = link(doc.Uri, doc.Title);
    entry.append(anchor);
    entry.addEventListener("invoke", () => anchor.click());
    menu.append(entry);
  }
  return withFlyout(button, menu, "popup-position");
}

/** PageHeader's CopyButton: the link plus the TeachingTip that explains it. */
function copyButton(): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = "flyout-anchor";
  const tip = document.createElement("winui-teaching-tip");
  tip.setAttribute("heading", "Quickly reference this sample!");
  tip.setAttribute(
    "subtitle",
    "Share with others or paste this link into the Run dialog to open the app to this page directly.",
  );
  tip.classList.add("tip-popup");
  // PageHeader.xaml shows the copied link in the Run dialog inside the tip.
  const shot = document.createElement("img");
  shot.src = assetUrl("assets/CopyLinkTeachingTip.png");
  shot.alt = "Image of copied text in Run dialog.";
  tip.append(shot);

  const actions = document.createElement("div");
  actions.setAttribute("slot", "actions");
  const got = document.createElement("winui-button");
  got.textContent = "Got it!";
  got.addEventListener("click", () => tip.removeAttribute("is-open"));
  actions.append(got);
  tip.append(actions);

  const button = iconButton("Copy", "Copy link", () => {
    navigator.clipboard?.writeText(location.href).catch(() => {});
    tip.toggleAttribute("is-open", true);
  });
  wrap.append(button, tip);
  return wrap;
}

/** PageHeader's ThemeButton: it switches the gallery between light and dark. */
function themeButton(): HTMLElement {
  return iconButton("Light", "Toggle theme", () => {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "Light" : "Dark";
    setGalleryTheme(next);
  });
}

export function itemPage(item: CatalogueItem): HTMLElement {
  const section = page("item:" + item.id);

  // ItemPage.xaml: a non-closable warning InfoBar sits above the page header for
  // experimental samples.
  if (item.isExperimental) {
    const bar = document.createElement("winui-info-bar");
    bar.setAttribute("severity", "warning");
    bar.setAttribute("is-open", "");
    bar.setAttribute("heading", "Experimental");
    bar.setAttribute(
      "message",
      "This sample uses an experimental Windows App SDK API that may change before release.",
    );
    bar.setAttribute("is-closable", "false");
    section.append(bar);
  }

  // PageHeader.xaml: the title with a subtle API button beside it, then a row of
  // Documentation/Source drop-downs at Margin="0,12,0,12".
  const head = document.createElement("header");
  head.className = "page-header";
  const titleRow = document.createElement("div");
  titleRow.className = "item-title-row";
  const heading = document.createElement("h1");
  heading.textContent = item.title;
  titleRow.append(heading);
  if (item.apiNamespace) titleRow.append(apiDetails(item));
  head.append(titleRow);

  // PageHeader.xaml row 2: the Documentation and Source drop-downs on the left, and the theme,
  // copy-link and favorite buttons on the right.
  const row = document.createElement("div");
  row.className = "item-actions";
  const left = document.createElement("div");
  left.className = "item-actions-left";
  if (item.docs.length) left.append(docsButton(item));
  const source = sourceButton(item);
  if (source) left.append(source);
  const separator = document.createElement("winui-app-bar-separator");
  const right = document.createElement("div");
  right.className = "item-actions-right";
  right.append(themeButton(), separator, copyButton(), favouriteButton(item));
  row.append(left, right);
  head.append(row);

  const body = document.createElement("div");
  body.className = "item-page";
  const description = document.createElement("p");
  description.className = "item-description";
  description.textContent = item.description || item.subtitle;
  body.append(description);

  // ItemPage.xaml's contentFrame: the sample itself, rendered from the XBF the gallery ships.
  const sample = document.createElement("div");
  sample.className = "sample-frame";
  body.append(sample);
  fetch(assetUrl("samples/" + encodeURIComponent(item.id) + ".json"))
    .then((response) => (response.ok ? response.json() : null))
    .then((file: XbfFile | null) => {
      if (file) sample.append(renderSample(file, item.id));
    })
    .catch(() => {});

  section.append(head, body);
  return section;
}

function settingsCard(
  heading: string,
  description: string,
  icon: string,
  action?: HTMLElement,
  vertical = false,
): HTMLElement {
  const card = document.createElement("winui-settings-card");
  card.setAttribute("heading", heading);
  if (description) card.setAttribute("description", description);
  if (icon) card.setAttribute("header-icon", icon);
  if (vertical) card.setAttribute("vertical", "");
  if (action) card.append(action);
  return card;
}

function link(href: string, text: string): HTMLElement {
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.target = "_blank";
  anchor.rel = "noreferrer";
  anchor.textContent = text;
  return anchor;
}

function stacked(...children: Node[]): HTMLElement {
  const box = document.createElement("div");
  box.className = "settings-stack";
  box.append(...children);
  return box;
}

function button(label: string, onClick: () => void, appearance = "standard"): HTMLElement {
  const element = document.createElement("winui-button") as HTMLElement & { appearance: string };
  element.textContent = label;
  element.appearance = appearance;
  element.addEventListener("click", onClick);
  return element;
}

export function settingsPage(
  theme: () => string,
  setTheme: (value: string) => void,
  pane: () => string,
  setPane: (value: string) => void,
): HTMLElement {
  const section = page("settings");
  const body = document.createElement("div");
  body.className = "settings";

  const appearance = document.createElement("h2");
  appearance.className = "section";
  appearance.textContent = "Appearance & behavior";

  const combo = document.createElement("winui-combo-box") as HTMLElement;
  for (const [value, label] of [
    ["Light", "Light"],
    ["Dark", "Dark"],
    ["Default", "Use system setting"],
  ]) {
    const option = document.createElement("winui-combo-box-item");
    option.setAttribute("value", value);
    option.textContent = label;
    combo.append(option);
  }
  combo.setAttribute("selected", theme());
  combo.addEventListener("selection-change", (event) =>
    setTheme((event as CustomEvent<string>).detail),
  );

  // SettingsPage.xaml: Header "Navigation style", a ComboBox of Left / Top.
  const location = document.createElement("winui-combo-box") as HTMLElement;
  for (const value of ["Left", "Top"]) {
    const option = document.createElement("winui-combo-box-item");
    option.setAttribute("value", value);
    option.textContent = value;
    location.append(option);
  }
  location.setAttribute("selected", pane());
  location.addEventListener("selection-change", (event) =>
    setPane((event as CustomEvent<string>).detail),
  );

  /* SettingsPage.xaml.cs:197 clears the persisted recently-visited list -- not the
     "recently added" grid, which the old selector (#recent .grid) was hitting. */
  const clear = button("Clear recents", () => clearRecents());
  clear.classList.add("wide");
  const unfavorite = button("Remove favorites", () => clearFavourites());
  unfavorite.classList.add("wide");

  const about = document.createElement("h2");
  about.className = "section";
  about.textContent = "About";

  const clone = document.createElement("code");
  clone.textContent = "git clone https://github.com/microsoft/WinUI-Gallery";

  body.append(
    appearance,
    settingsCard("App theme", "Select which app theme to display", "Color", combo),
    settingsCard("Navigation style", "", "NavigationStyle", location),
    soundCard(),
    settingsCard(
      "Manage samples",
      "Clear your recent or favorite samples",
      "ViewAll",
      (() => {
        const row = document.createElement("div");
        row.className = "settings-row";
        row.append(clear, unfavorite);
        return row;
      })(),
    ),
    about,
    aboutSection(),
  );

  section.append(header("Settings"), body);
  return section;
}

/** SettingsPage.xaml's SettingsExpander for sound: a switch and a disabled child card. */
function soundCard(): HTMLElement {
  const toggle = document.createElement("winui-toggle-switch") as HTMLElement;
  toggle.setAttribute("aria-label", "Sound");
  const card = settingsCard("Sound", "Controls provide audible feedback", "MusicNote", toggle);
  card.setAttribute("expandable", "");

  const spatialToggle = document.createElement("winui-toggle-switch") as HTMLElement;
  spatialToggle.setAttribute("aria-label", "Enable Spatial Audio");
  spatialToggle.setAttribute("disabled", "");
  const spatial = document.createElement("winui-settings-card");
  spatial.setAttribute("slot", "children");
  spatial.setAttribute("heading", "Enable Spatial Audio");
  spatial.setAttribute("disabled", "");
  spatial.append(spatialToggle);
  const link = document.createElement("a");
  link.href = "https://learn.microsoft.com/windows/apps/design/input/sound-spatial";
  link.textContent = "Learn more about enabling sounds in your app";
  link.setAttribute("slot", "children");
  card.append(spatial, link);
  return card;
}

/**
 * SettingsPage.xaml's About section: one SettingsExpander holding the version line and four
 * cards, collapsed until it is opened.
 */
function aboutSection(): HTMLElement {
  const expander = settingsCard("WinUI Gallery", "\u00a9 2026 Microsoft. All rights reserved.", "");
  expander.setAttribute("expandable", "");

  const clone = document.createElement("code");
  clone.textContent = "git clone https://github.com/microsoft/WinUI-Gallery";

  const cards = [
    settingsCard("To clone this repository", "", "", clone, true),
    settingsCard(
      "File a bug or request new sample",
      "",
      "",
      link(
        "https://github.com/microsoft/WinUI-Gallery/issues/new/choose",
        "Open the issue chooser",
      ),
    ),
    settingsCard(
      "Dependencies & references",
      "",
      "",
      stacked(
        link("https://aka.ms/windowsappsdk", "Windows App SDK 2.6.6"),
        link("https://aka.ms/winui", "WinUI 3"),
        link("https://aka.ms/toolkit/windows", "Windows Community Toolkit"),
        link("https://github.com/WilliamABradley/ColorCode-Universal", "ColorCode-Universal"),
        link("https://github.com/Microsoft/Win2D", "Win2D"),
        link("https://github.com/Microsoft/CsWin32", "CsWin32"),
      ),
      true,
    ),
    settingsCard(
      "THIS CODE AND INFORMATION IS PROVIDED \u2018AS IS\u2019 WITHOUT WARRANTY OF ANY KIND, EITHER EXPRESSED OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE IMPLIED WARRANTIES OF MERCHANTABILITY AND/OR FITNESS FOR A PARTICULAR PURPOSE.",
      "",
      "",
      stacked(
        link("https://go.microsoft.com/fwlink/?LinkId=822631", "Microsoft Services Agreement"),
        link("https://go.microsoft.com/fwlink/?LinkId=521839", "Microsoft Privacy Statement"),
      ),
      true,
    ),
  ];
  for (const card of cards) {
    card.setAttribute("slot", "children");
    expander.append(card);
  }
  return expander;
}

/*
 * SearchResultsPage.xaml:15-23 picks the NoResults picture from the theme dictionaries, so it
 * follows the app's RequestedTheme; only a missing data-theme falls back to the colour scheme.
 */
const themedImages = new Map<HTMLImageElement, () => void>();
let themeWatcher: MutationObserver | null = null;

function themeImage(lightSrc: string, darkSrc: string): HTMLImageElement {
  const image = document.createElement("img");
  const apply = () => {
    const theme = document.documentElement.dataset.theme;
    const system = window.matchMedia("(prefers-color-scheme: dark)").matches;
    const dark = theme === "dark" || (theme !== "light" && system);
    image.src = dark ? darkSrc : lightSrc;
  };
  themedImages.set(image, apply);
  if (!themeWatcher) {
    themeWatcher = new MutationObserver(() => {
      for (const [element, refresh] of themedImages) {
        if (element.isConnected) refresh();
        else themedImages.delete(element);
      }
    });
    themeWatcher.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-theme"],
    });
  }
  apply();
  return image;
}

/*
 * SearchResultsPage.xaml:74-97 is an InfoBar titled "Search tips" with a &#xEA80; Lightbulb
 * IconSource, IsClosable="False", MaxWidth 500 and an AccentTextFillColorPrimaryBrush foreground
 * over three bullet paragraphs. InfoBar.xaml supplies the metrics: the informational fill, the
 * CardStrokeColorDefaultBrush edge at ControlCornerRadius, InfoBarMinHeight 48,
 * InfoBarContentRootPadding 16,0,0,0, a 16px icon at InfoBarIconMargin 0,16,14,16, the 14px
 * SemiBold title 14px below the top, and the content area 16px from the right and bottom edges.
 */
function searchTips(): HTMLElement {
  const bar = document.createElement("div");
  bar.className = "search-tips";
  bar.setAttribute("role", "status");
  bar.style.cssText =
    "display:grid;grid-template-columns:auto 1fr;align-items:start;text-align:left;" +
    "width:100%;max-width:500px;min-height:48px;padding:0 0 0 16px;" +
    "border:1px solid var(--winui-card-stroke);border-radius:4px;" +
    "background:var(--winui-attention-background);";

  const icon = glyph("Lightbulb");
  icon.style.cssText = "margin:16px 14px 16px 0;color:var(--winui-accent);";

  const body = document.createElement("div");
  body.style.cssText = "margin:0 16px 16px 0;";

  const title = document.createElement("strong");
  title.style.cssText =
    "display:block;margin-top:14px;font-size:14px;font-weight:600;color:var(--winui-accent);";
  title.textContent = "Search tips";

  const list = document.createElement("div");
  list.style.cssText = "margin-top:2px;font-size:14px;line-height:20px;";
  for (const line of [
    "Search by sample name, for example, Button.",
    "Search by concept, for example, Data binding.",
    "Search by keyword, for example, Animation.",
  ]) {
    const entry = document.createElement("p");
    entry.style.margin = "0";
    entry.textContent = "\u2022 " + line;
    list.append(entry);
  }

  body.append(title, list);
  bar.append(icon, body);
  return bar;
}

function noResults(query: string): HTMLElement {
  const panel = document.createElement("div");
  panel.className = "no-results";

  const image = themeImage("/assets/NoResults.light.webp", "/assets/NoResults.dark.webp");
  image.className = "no-results-image";
  image.alt = "";

  const title = document.createElement("h2");
  title.textContent = 'No results found for "' + query + '"';
  const hint = document.createElement("p");
  hint.textContent = "Try a different search term or browse the samples below.";

  // SearchResultsPage.xaml:99-118: an AccentButtonStyle button, Padding 15,9,15,10,
  // CornerRadius 20, Margin 0,12,0,0, with the F0E2 GridView glyph at 14px and an 8px gap.
  const all = document.createElement("winui-button") as HTMLElement & { appearance: string };
  all.appearance = "accent";
  all.classList.add("pill");
  all.style.marginTop = "12px";
  const icon = glyph("GridView");
  icon.setAttribute("size", "14");
  icon.classList.add("icon");
  all.append(icon, document.createTextNode("View all samples"));
  all.addEventListener("click", () => onNavigate("all"));

  panel.append(image, title, hint, searchTips(), all);
  return panel;
}

export function searchPage(query: string, catalogue: CatalogueGroup[]): HTMLElement {
  const section = page("search:" + query);
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  const matches = (item: CatalogueItem) =>
    tokens.every(
      (token) =>
        item.title.toLowerCase().includes(token) ||
        item.subtitle.toLowerCase().includes(token) ||
        item.tags.some((tag) => tag.toLowerCase().includes(token)),
    );

  const groups = catalogue
    .map((group) => ({ title: group.title, items: group.items.filter(matches) }))
    .filter((group) => group.items.length > 0);

  if (groups.length === 0) {
    // SearchResultsPage.xaml:55-58 centres the panel vertically in the page area.
    section.style.cssText = "display:flex;flex-direction:column;min-height:100%";
    const panel = noResults(query);
    panel.style.margin = "auto 0";
    section.append(panel);
    return section;
  }

  const filters = [{ title: "All", items: groups.flatMap((group) => group.items) }].concat(groups);

  // SearchResultsPage.xaml: a NavigationView in Top mode over a GridView. Filter.ToString()
  // is "Name (count)".
  const nav = document.createElement("winui-navigation-view");
  nav.className = "search-filters";
  nav.setAttribute("pane-display-mode", "top");
  nav.setAttribute("is-settings-visible", "false");
  nav.setAttribute("aria-label", "Search results");
  const list = document.createElement("div");
  list.className = "search-results";

  filters.forEach((filter, index) => {
    const tab = document.createElement("winui-navigation-item");
    tab.setAttribute("value", String(index));
    tab.textContent = filter.title + " (" + filter.items.length + ")";
    nav.append(tab);
  });
  nav.selected = "0";
  nav.addEventListener("selection-change", (event) => {
    const chosen = filters[Number((event as CustomEvent<string>).detail)];
    if (chosen) list.replaceChildren(grid(chosen.items));
  });

  list.append(grid(filters[0].items));
  section.append(nav, list);
  return section;
}
