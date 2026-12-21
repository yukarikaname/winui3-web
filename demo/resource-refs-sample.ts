/* The dump drops ResourceDictionary values, so references it keeps -- the Spacing page's
   CardsImage/DialogImage, XamlResources' ThemeString/ImageSource/BackgroundBrush/TextBrush
   -- resolve to nothing. The builder tags them (data-resource-ref for text and images,
   data-resource-brush for painted colours); this binder resolves the keys the gallery
   defines -- SpacingPage.xaml:27-32 and XamlResourcesPage.xaml:176-192 -- per theme, and
   follows the page's theme switch the way ThemeDictionaries do. */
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
  },
};

function isDark(): boolean {
  const theme = document.documentElement.getAttribute("data-theme");
  if (theme) return theme === "dark";
  return matchMedia("(prefers-color-scheme: dark)").matches;
}

export function bindResourceRefsSample(root: HTMLElement) {
  const page = new URLSearchParams(location.search).get("page") ?? "";
  const resources = PAGE_RESOURCES[page];
  const dimensions = PAGE_DIMENSIONS[page];
  if (!resources && !dimensions) return;
  const update = () => {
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
    if (!resources) return;
    const side = isDark() ? "dark" : "light";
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
  };
  update();
  /* The theme switch sets data-theme on the root; without it the OS preference rules. */
  new MutationObserver(update).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"],
  });
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", update);
}
