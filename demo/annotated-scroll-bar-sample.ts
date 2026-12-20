import { WinUIItemsRepeater } from "../src/items/items-repeater.js";

/* AnnotatedScrollBarPage.xaml.cs: PopulateColorCollection tiles the repeater with the five
   Microsoft.UI.Colors the page names -- Azure x32, Crimson x50, Cyan x8, Fuchsia x70,
   Gold x90 -- and the ItemTemplate paints each brush as a 112x82 tile with a 4px margin and
   a 4px corner radius (AnnotatedScrollBarPage.xaml:35-45). The UniformGridLayout's cells
   carry the item plus its margin, 120x90. The color values come from the framework's own
   table (KnownColors.h: Azure 0xFFF0FFFF, Crimson 0xFFDC143C, Cyan 0xFF00FFFF,
   Fuchsia 0xFFFF00FF, Gold 0xFFFFD700). */
const COLOR_COUNTS: Array<[string, number]> = [
  ["#F0FFFF", 32], // Azure
  ["#DC143C", 50], // Crimson
  ["#00FFFF", 8], // Cyan
  ["#FF00FF", 70], // Fuchsia
  ["#FFD700", 90], // Gold
];

export function bindAnnotatedScrollBarSample(names: Map<string, HTMLElement>) {
  const repeater = names.get("itemsRepeater") as WinUIItemsRepeater | undefined;
  if (!repeater) return;
  const colors: string[] = [];
  for (const [color, count] of COLOR_COUNTS) {
    for (let index = 0; index < count; index++) colors.push(color);
  }
  repeater.viewport = repeater.parentElement;
  repeater.layout = "uniform-grid";
  repeater.columns = 0;
  repeater.itemWidth = 120;
  repeater.itemHeight = 90;
  repeater.spacing = 0;
  repeater.itemTemplate = (value) => {
    const tile = document.createElement("div");
    Object.assign(tile.style, {
      width: "112px",
      height: "82px",
      margin: "4px",
      borderRadius: "4px",
      background: String(value),
    });
    return tile;
  };
  repeater.items = colors;
}
