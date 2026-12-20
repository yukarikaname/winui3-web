import { assetUrl } from "./base.js";

/* PipsPagerPage.xaml.cs:14-23 -- Pictures lists the eight gallery landscape images, and
   the page binds the FlipView's ItemsSource to it and the PipsPager's NumberOfPages to its
   count, with SelectedPageIndex TwoWay to Gallery.SelectedIndex (PipsPagerPage.xaml:14-32).
   The dump keeps neither, so the binder fills the FlipView from the same literal list and
   keeps the pair in sync. The Image control's default stretch is not in the checkout; the
   photos fill the dump's 400x270 window. */
const PICTURES = [
  "ms-appx:///Assets/SampleMedia/LandscapeImage1.jpg",
  "ms-appx:///Assets/SampleMedia/LandscapeImage2.jpg",
  "ms-appx:///Assets/SampleMedia/LandscapeImage3.jpg",
  "ms-appx:///Assets/SampleMedia/LandscapeImage4.jpg",
  "ms-appx:///Assets/SampleMedia/LandscapeImage5.jpg",
  "ms-appx:///Assets/SampleMedia/LandscapeImage6.jpg",
  "ms-appx:///Assets/SampleMedia/LandscapeImage7.jpg",
  "ms-appx:///Assets/SampleMedia/LandscapeImage8.jpg",
];

type FlipHost = HTMLElement & {
  selected: number;
  items: unknown[];
  itemTemplate: string | ((data: unknown) => unknown);
};
type PipsHost = HTMLElement & { numberOfPages: number; selectedPageIndex: number };

export function bindPipsPagerSample(names: Map<string, HTMLElement>) {
  const gallery = names.get("Gallery") as FlipHost | undefined;
  const pips = names.get("FlipViewPipsPager") as PipsHost | undefined;
  if (!gallery || !pips) return;
  gallery.items = PICTURES;
  gallery.itemTemplate = (source) => {
    const image = document.createElement("img");
    image.src = assetUrl(String(source).replace(/^ms-appx:\/\//, ""));
    image.alt = "";
    Object.assign(image.style, {
      display: "block",
      width: "400px",
      height: "270px",
      maxWidth: "100%",
      objectFit: "cover",
    });
    return image;
  };
  pips.numberOfPages = PICTURES.length;
  // SelectedPageIndex is TwoWay to Gallery.SelectedIndex.
  gallery.addEventListener("selection-change", (event) => {
    pips.selectedPageIndex = Number((event as CustomEvent).detail ?? 0);
  });
  pips.addEventListener("selection-change", (event) => {
    gallery.selected = Number((event as CustomEvent).detail ?? 0);
  });

  /* TestPipsPager2's Prev/Next button combos set the pager's button visibility
     (PipsPagerPage.xaml.cs:55-110); the Orientation and WrapMode combos' properties are not
     in the port yet, so those two stay unwired. */
  const pager2 = names.get("TestPipsPager2") as
    (HTMLElement & { previousButtonVisibility: string; nextButtonVisibility: string }) | undefined;
  if (pager2) {
    const visibilityOf = (value: unknown) => {
      const text = String(value ?? "");
      return text === "Collapsed"
        ? "collapsed"
        : text === "VisibleOnPointerOver"
          ? "pointerover"
          : "visible";
    };
    const bindVisibility = (
      comboName: string,
      property: "previousButtonVisibility" | "nextButtonVisibility",
    ) => {
      const combo = names.get(comboName) as (HTMLElement & { selectedValue?: unknown }) | undefined;
      if (!combo) return;
      combo.addEventListener("selection-change", (event) => {
        pager2[property] = visibilityOf((event as CustomEvent).detail);
      });
      pager2[property] = visibilityOf(combo.selectedValue);
    };
    bindVisibility("PrevButtonComboBox", "previousButtonVisibility");
    bindVisibility("NextButtonComboBox", "nextButtonVisibility");
  }
}
