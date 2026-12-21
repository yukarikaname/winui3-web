/* The dump drops ResourceDictionary values, so references it keeps -- the Spacing page's
   CardsImage/DialogImage, XamlResources' ThemeString/ImageSource/BackgroundBrush/TextBrush
   and the static PrimaryColor/HighlightBrush/FontColor/BackgroundColor -- resolve to
   nothing. The builder tags them (data-resource-ref for text and images,
   data-resource-brush for painted colours); this binder resolves the keys the gallery
   defines -- SpacingPage.xaml:27-32 and XamlResourcesPage.xaml:12-14,86,176-192 -- per
   theme, follows the page's theme switch the way ThemeDictionaries do, and carries the
   framework brush keys that flip with the theme (FRAMEWORK_BRUSHES below). */
import { assetUrl } from "./base.js";

type Themed = { light: string; dark: string };

/* Numeric resources the dump keeps as dimension references, applied to the width and
   height the builder tagged: SwatchSize, SplitButtonPage.xaml:11 -- the square colour
   swatch inside the "Font color" button. */
const PAGE_DIMENSIONS: Record<string, Record<string, string>> = {
  SplitButton: { SwatchSize: "32px" },
};

const PAGE_RESOURCES: Record<string, Record<string, Themed>> = {
  Spacing: {
    CardsImage: {
      light: "Assets/Design/Cards.light.png",
      dark: "Assets/Design/Cards.dark.png",
    },
    DialogImage: {
      light: "Assets/Design/Dialog.light.png",
      dark: "Assets/Design/Dialog.dark.png",
    },
  },
  XamlResources: {
    ThemeString: { light: "Light theme", dark: "Dark theme" },
    ImageSource: {
      light: "Assets/SampleMedia/Light_Image.png",
      dark: "Assets/SampleMedia/Dark_Image.png",
    },
    BackgroundBrush: { light: "#EEE", dark: "#333" },
    TextBrush: { light: "#333", dark: "#EEE" },
    /* The page's own static resources: XamlResourcesPage.xaml:12-14 and :86. They do
       not flip with the theme, so both sides carry the same value. */
    PrimaryColor: { light: "#0078D4", dark: "#0078D4" },
    HighlightBrush: { light: "#A94DC1", dark: "#A94DC1" },
    FontColor: { light: "#FFFFFF", dark: "#FFFFFF" },
    BackgroundColor: { light: "#E2241A", dark: "#E2241A" },
  },
};

/* Framework brush keys the samples name that xaml/node.ts' theme-independent BRUSH map
   cannot carry: these flip with the theme, so the binder resolves them the way it
   resolves page-local resources. The XAML files write colors #AARRGGBB; CSS reads
   #RRGGBBAA, and this binder sets the value as raw CSS, so every color below is
   converted -- all four are opaque, alpha FF, and drop the prefix. */
const FRAMEWORK_BRUSHES: Record<string, Themed> = {
  /* Common_themeresources_any.xaml: the Default dictionary (:34) is the dark theme
     (TextFillColorPrimary #FFFFFF at :5), the Light dictionary (:238) the light one.
     The XAML #C9FFFFFF is alpha C9 over FFFFFF -- CSS spells that #FFFFFFC9; the
     dark #B31C1C1C likewise becomes #1C1C1CB3. */
  ControlOnImageFillColorDefaultBrush: { light: "#FFFFFFC9", dark: "#1C1C1CB3" },
  /* generic.xaml resolves these legacy brushes through the SystemBaseHigh/ChromeHigh/
     ChromeGray colors: the Light dictionary at :4132/:4144/:4149, the Default (dark
     baseline) at :207/:219/:224. All opaque. */
  SystemControlForegroundBaseHighBrush: { light: "#000000", dark: "#FFFFFF" },
  SystemControlForegroundChromeHighBrush: { light: "#CCCCCC", dark: "#767676" },
  SystemControlForegroundChromeGrayBrush: { light: "#767676", dark: "#767676" },
};

function isDark(): boolean {
  const theme = document.documentElement.getAttribute("data-theme");
  if (theme) return theme === "dark";
  return matchMedia("(prefers-color-scheme: dark)").matches;
}

export function bindResourceRefsSample(root: HTMLElement, page = "") {
  /* The page name comes from the caller -- the demo navigates in-app, and the URL keeps
     no ?page= once the shell has loaded, so the query string is only the fallback. */
  const pageName = page || (new URLSearchParams(location.search).get("page") ?? "");
  const resources = PAGE_RESOURCES[pageName];
  const dimensions = PAGE_DIMENSIONS[pageName];
  /* A page whose dump only keeps framework brush references still needs the observer:
     InkCanvas' canvas border, the Iconography tiles' overlay buttons, the Acrylic
     page's filled rectangles. */
  if (!resources && !dimensions && !root.querySelector("[data-resource-brush]")) return;
  let mounted = false;
  const update = () => {
    /* The demo is an SPA: navigating away removes the root, and the observer and media
       listener would keep it alive until the next theme event -- the design-guidance
       and theme-shadow binders self-clean the same way. */
    if (root.isConnected) mounted = true;
    else if (mounted) {
      observer.disconnect();
      media.removeEventListener("change", update);
      return;
    }
    /* Dimension references are theme-invariant; the builder tagged the width and height
       the dump kept as a resource reference. */
    for (const el of root.querySelectorAll<HTMLElement>(
      "[data-resource-width], [data-resource-height]",
    )) {
      for (const [key, style] of [
        ["resourceWidth", "width"],
        ["resourceHeight", "height"],
      ] as const) {
        const ref = el.dataset[key];
        const dim = ref ? dimensions?.[ref] : undefined;
        if (dim) el.style[style] = dim;
      }
    }
    const side = isDark() ? "dark" : "light";
    if (resources) {
      for (const el of root.querySelectorAll<HTMLElement>(
        "[data-resource-ref], [data-resource-brush]",
      )) {
        /* An element can carry both a brush and a text reference -- the ThemeString
           subtitle paints with TextBrush and reads ThemeString -- so the two resolve
           independently. */
        const brush = el.dataset.resourceBrush;
        const brushValue = brush ? resources[brush]?.[side] : undefined;
        if (brushValue) {
          /* paint() names properties camelCase; CSS custom setting wants kebab-case. */
          const prop = (el.dataset.resourceBrushProp ?? "background").replace(
            /[A-Z]/g,
            (letter) => "-" + letter.toLowerCase(),
          );
          el.style.setProperty(prop, brushValue);
        }
        const ref = el.dataset.resourceRef;
        const value = ref ? resources[ref]?.[side] : undefined;
        if (!value) continue;
        if (el.tagName === "IMG") (el as HTMLImageElement).src = assetUrl(value);
        else el.textContent = value;
      }
    }
    /* Framework brush tags the page-local pass did not resolve -- the key sets are
       disjoint, so each tag lands exactly once. */
    for (const el of root.querySelectorAll<HTMLElement>("[data-resource-brush]")) {
      const key = el.dataset.resourceBrush;
      const value = key ? FRAMEWORK_BRUSHES[key]?.[side] : undefined;
      if (!value) continue;
      const prop = (el.dataset.resourceBrushProp ?? "background").replace(
        /[A-Z]/g,
        (letter) => "-" + letter.toLowerCase(),
      );
      el.style.setProperty(prop, value);
    }
  };
  /* The theme switch sets data-theme on the root; without it the OS preference rules. */
  const observer = new MutationObserver(update);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  const media = matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", update);
  update();
}
