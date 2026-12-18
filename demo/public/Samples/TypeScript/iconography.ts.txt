import { assetUrl } from "./base.js";
import type { SampleCodePresenterElement } from "./code-presenter.js";
import { iconSymbolNames } from "./iconography-symbols.generated.js";

interface IconData {
  Name: string;
  Code: string;
  Tags: string[];
  IsSegoeFluentOnly?: boolean;
  Character: string;
  CodeGlyph: string;
  TextGlyph: string;
  SymbolName: string | null;
}

type ItemsView = HTMLElement & {
  layout: string;
  currentItemIndex: number;
  select: (index: number) => void;
};
type SuggestBox = HTMLElement & { value: string; queryIcon: string };
type ActionButton = HTMLElement & { disabled: boolean; flyout: HTMLElement | null };

let dataPromise: Promise<IconData[]> | undefined;

/** IconsDataSource.LoadIcons plus IconData's computed glyph and SymbolName properties. */
function loadIcons() {
  dataPromise ??= fetch(assetUrl("Samples/Iconography/IconsData.json"))
    .then((response) => {
      if (!response.ok) throw new Error("IconsData.json: HTTP " + response.status);
      return response.json() as Promise<IconData[]>;
    })
    .then((icons) =>
      icons.map((icon) => ({
        ...icon,
        Character: String.fromCodePoint(parseInt(icon.Code, 16)),
        CodeGlyph: "\\u" + icon.Code,
        TextGlyph: "&#x" + icon.Code + ";",
        SymbolName: iconSymbolNames.has(icon.Name) ? icon.Name : null,
      })),
    );
  return dataPromise;
}

/** CommunityToolkit EmptyCollectionToObjectConverter, used by the two x:Load attributes. */
export function emptyCollectionToObject<T>(
  collection: readonly T[],
  emptyValue: unknown,
  notEmptyValue: unknown,
) {
  return collection.length === 0 ? emptyValue : notEmptyValue;
}

/** x:Load detaches the subtree rather than merely painting it with Visibility=Collapsed. */
function setXLoad(element: HTMLElement & { __marker?: Comment }, load: unknown) {
  let marker = element.__marker;
  if (!marker) {
    marker = document.createComment("x:Load");
    element.__marker = marker;
    element.replaceWith(marker);
  }
  if (load === true) marker.parentNode?.insertBefore(element, marker);
  else element.remove();
}

function tile(icon: IconData, index: number): HTMLElement {
  const item = document.createElement("winui-list-view-item");
  item.className = "x-icon-container";
  item.dataset.index = String(index);
  item.setAttribute("aria-label", icon.Name);
  item.title = icon.Name;
  item.style.cssText =
    "display:grid;grid-template-rows:1fr auto;place-items:center;width:96px;height:96px;padding:0;margin:0";
  const glyph = document.createElement("span");
  glyph.className = "x-glyph x-icon-glyph";
  glyph.setAttribute("aria-hidden", "true");
  glyph.textContent = icon.Character;
  const name = document.createElement("span");
  name.className = "x-icon-name";
  name.textContent = icon.Name;
  item.append(glyph, name);
  return item;
}

function setDisabled(button: HTMLElement & { disabled: boolean }, disabled: boolean) {
  button.disabled = disabled;
  button.toggleAttribute("disabled", disabled);
}

/** IconographyPage.xaml.cs: data, filtering, selection details, Tags and SVG actions. */
export function bindIconography(names: Map<string, HTMLElement>) {
  const view = names.get("IconsItemsView") as ItemsView | undefined;
  const suggest = names.get("IconsAutoSuggestBox") as SuggestBox | undefined;
  const sidePanel = names.get("SidePanel");
  if (!view || !suggest || !sidePanel) return;
  suggest.queryIcon = "Find";
  view.layout = "uniform-grid";
  let tagsView = names.get("TagsItemsView") as (ItemsView & { items: unknown[] }) | undefined;
  let noTags = names.get("NoTagsTextBlock");
  const copyGlyph = names.get("CopyGlyphButton");
  const svgActions = names.get("SvgActionsButton") as ActionButton | undefined;
  const sample = view.closest(".x-sample") ?? view.parentElement;
  const announcer = document.createElement("div");
  announcer.className = "x-icon-announcer";
  announcer.setAttribute("role", "status");
  announcer.setAttribute("aria-live", "polite");
  sample?.append(announcer);

  let icons: IconData[] = [];
  let currentItems: IconData[] = [];
  let selected: IconData | undefined;
  let selectedSvg = "";
  let searchVersion = 0;
  let svgVersion = 0;

  // XBF stores x:Load subtrees as empty DeferredElement placeholders. Recreate the two
  // published nodes and their anchors; selected tags then decide whether each one exists.
  const tagsLabel = names.get("TagsLabel");
  if (!tagsView && tagsLabel?.nextElementSibling) {
    const deferred = tagsLabel.nextElementSibling;
    const noTagsDeferred = deferred.nextElementSibling;
    const marker = document.createComment("x:Load");
    deferred.replaceWith(marker);
    tagsView = document.createElement("winui-items-view") as ItemsView & { items: unknown[] };
    tagsView.dataset.xName = "TagsItemsView";
    tagsView.setAttribute("selection-mode", "None");
    tagsView.setAttribute("is-item-invoked-enabled", "");
    tagsView.style.margin = "8px 0 4px";
    (tagsView as HTMLElement & { __marker?: Comment }).__marker = marker;
    names.set("TagsItemsView", tagsView);
    if (noTagsDeferred) {
      const noTagsMarker = document.createComment("x:Load");
      noTagsDeferred.replaceWith(noTagsMarker);
      noTags = document.createElement("winui-text-block");
      noTags.dataset.xName = "NoTagsTextBlock";
      noTags.setAttribute("size", "caption");
      noTags.setAttribute("color", "secondary");
      noTags.style.margin = "4px 0 0";
      noTags.textContent = "No tags available.";
      (noTags as HTMLElement & { __marker?: Comment }).__marker = noTagsMarker;
      names.set("NoTagsTextBlock", noTags);
    }
  }

  const setCode = (name: string, source: string) => {
    (names.get(name) as SampleCodePresenterElement | undefined)?.setCode(source);
  };
  const setCodeAfterLabel = (label: string, source: string) => {
    const labelElement = [...sidePanel.querySelectorAll("winui-text-block")].find(
      (element) => element.textContent === label,
    );
    (labelElement?.nextElementSibling as SampleCodePresenterElement | undefined)?.setCode(source);
  };
  const setSymbolVisibility = (name: string, visible: boolean) => {
    const presenter = names.get(name);
    if (!presenter) return;
    presenter.hidden = !visible;
    if (presenter.previousElementSibling instanceof HTMLElement) {
      presenter.previousElementSibling.hidden = !visible;
    }
  };

  const updateSvg = (icon: IconData) => {
    const version = ++svgVersion;
    selectedSvg = "";
    setCode("SVGCodePresenter", "");
    if (svgActions) setDisabled(svgActions, true);
    const presenter = names.get("SVGCodePresenter");
    if (presenter) presenter.dataset.svgState = "loading";
    void fetch(assetUrl("iconset/svg/u" + icon.Code + ".svg"))
      .then(async (response) => {
        const source = await response.text();
        if (version !== svgVersion) return;
        if (!response.ok || !source.trimStart().startsWith("<svg")) {
          if (presenter) presenter.dataset.svgState = "missing";
          setCode("SVGCodePresenter", "Could not create SVG: This icon has no outline to export.");
          announcer.textContent = "Could not create SVG: This icon has no outline to export.";
          return;
        }
        // IconSvgExporter uses Segoe outlines. iconset carries those same outlines locally;
        // the 117 glyphs absent from this older set are reported, never replaced with <text>.
        selectedSvg = source.replace("<svg ", '<svg width="32" height="32" ');
        if (version !== svgVersion) return;
        if (presenter) presenter.dataset.svgState = "ready";
        setCode("SVGCodePresenter", selectedSvg.replace(/\n/g, " "));
        if (svgActions) setDisabled(svgActions, false);
      })
      .catch(() => {
        if (version !== svgVersion) return;
        if (presenter) presenter.dataset.svgState = "missing";
        setCode("SVGCodePresenter", "Could not create SVG: This icon has no outline to export.");
      });
  };

  const selectIcon = (icon: IconData) => {
    selected = icon;
    sidePanel.dataset.selected = icon.Name;
    copyGlyph?.querySelector(".copy-content")?.replaceChildren(icon.Character);
    const warning = copyGlyph?.parentElement?.querySelector(":scope > .x-stack");
    if (warning instanceof HTMLElement) warning.hidden = !icon.IsSegoeFluentOnly;
    setCodeAfterLabel("Icon name", icon.Name);
    setCodeAfterLabel("Text glyph", icon.TextGlyph);
    setCodeAfterLabel("Code glyph", icon.CodeGlyph);
    setCode("XAMLCodePresenterFont", `<FontIcon Glyph="${icon.TextGlyph}" />`);
    setCode(
      "CSharpCodePresenterFont",
      'FontIcon icon = new FontIcon();\nicon.Glyph = "' + icon.CodeGlyph + '";',
    );
    const hasSymbol = icon.SymbolName !== null;
    setCode(
      "XAMLCodePresenterSymbol",
      hasSymbol ? `<SymbolIcon Symbol="${icon.SymbolName}" />` : "",
    );
    setCode(
      "CSharpCodePresenterSymbol",
      hasSymbol
        ? "SymbolIcon icon = new SymbolIcon();\nicon.Symbol = Symbol." + icon.SymbolName + ";"
        : "",
    );
    setSymbolVisibility("XAMLCodePresenterSymbol", hasSymbol);
    setSymbolVisibility("CSharpCodePresenterSymbol", hasSymbol);

    if (tagsView) {
      tagsView.layout = "wrap";
      tagsView.items = icon.Tags;
    }
    if (tagsView) {
      setXLoad(
        tagsView as HTMLElement & { __marker?: Comment },
        emptyCollectionToObject(icon.Tags, false, true),
      );
    }
    if (noTags) setXLoad(noTags, emptyCollectionToObject(icon.Tags, true, false));
    updateSvg(icon);
  };

  view.addEventListener("selection-change", () => {
    const index = view.currentItemIndex;
    if (index >= 0 && index < currentItems.length) selectIcon(currentItems[index]);
  });

  const filter = (search: string) => {
    const version = ++searchVersion;
    view.replaceChildren();
    const words = search.split(" ");
    const folded = words.map((word) => word.toLocaleLowerCase());
    queueMicrotask(() => {
      if (version !== searchVersion) return;
      currentItems = icons.filter((icon) =>
        folded.every((word) => {
          const matches = (value: string) => value.toLocaleLowerCase().includes(word);
          return matches(icon.Code) || matches(icon.Name) || icon.Tags.some(matches);
        }),
      );
      const fragment = document.createDocumentFragment();
      currentItems.forEach((icon, index) => fragment.append(tile(icon, index)));
      view.replaceChildren(fragment);
      view.dataset.count = String(currentItems.length);
      const count = currentItems.length;
      announcer.textContent =
        count === 0 ? "No icons found." : count === 1 ? "1 icon found." : count + " icons found.";
      if (count > 0) queueMicrotask(() => view.select(0));
    });
  };
  suggest.addEventListener("text-change", (event) => {
    filter((event as CustomEvent<string>).detail);
  });
  tagsView?.addEventListener("item-invoked", (event) => {
    const tag = (event as CustomEvent<unknown>).detail;
    if (typeof tag !== "string") return;
    suggest.value = tag;
    filter(tag);
  });

  copyGlyph?.addEventListener("click", () => {
    if (!selected) return;
    void navigator.clipboard
      ?.writeText(selected.Character)
      .then(() => {
        announcer.textContent = "Glyph copied.";
      })
      .catch(() => {
        // Clipboard permission belongs to the browser; a denial is not an unhandled rejection.
      });
  });
  const flyout = svgActions?.flyout;
  for (const item of flyout?.querySelectorAll("winui-menu-flyout-item") ?? []) {
    if (item.textContent === "Copy SVG") {
      item.addEventListener("click", () => {
        if (!selectedSvg) return;
        void navigator.clipboard
          ?.writeText(selectedSvg)
          .then(() => {
            announcer.textContent = "SVG copied.";
          })
          .catch(() => {
            // Clipboard permission belongs to the browser; a denial is not an unhandled rejection.
          });
      });
    } else if (item.textContent === "Save SVG...") {
      item.addEventListener("click", () => {
        if (!selected || !selectedSvg || !svgActions) return;
        setDisabled(svgActions, true);
        try {
          const url = URL.createObjectURL(new Blob([selectedSvg], { type: "image/svg+xml" }));
          const link = document.createElement("a");
          link.href = url;
          link.download = selected.Name + ".svg";
          link.click();
          setTimeout(() => URL.revokeObjectURL(url), 0);
          announcer.textContent = "SVG saved.";
        } finally {
          setDisabled(svgActions, !selectedSvg);
        }
      });
    }
  }

  void loadIcons().then((loaded) => {
    icons = loaded;
    currentItems = icons;
    sidePanel.hidden = false;
    filter(suggest.value);
  });
}
