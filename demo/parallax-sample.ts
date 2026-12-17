import { assetUrl } from "./base.js";

type ParallaxHost = HTMLElement & { source: HTMLElement | null };

/** ParallaxViewPage.xaml.cs: sorted ControlInfoDataSource items and ElementName sources. */
export function bindParallaxSample(names: Map<string, HTMLElement>) {
  const list = names.get("listView");
  const first = names.get("parallaxView") as ParallaxHost | undefined;
  if (list && first?.tagName === "WINUI-PARALLAX-VIEW") {
    first.source = list;
    // Grid measurement constrains ListView's ScrollViewer to the available height.
    list.style.maxHeight = "100%";
    if (!list.dataset.parallaxLoaded) {
      list.dataset.parallaxLoaded = "true";
      void fetch(assetUrl("controls.json"))
        .then((response) => response.json())
        .then((data) => {
          if (!list.isConnected) return;
          const items = data.groups
            .flatMap((group: { items: Array<{ title: string }> }) => group.items)
            .sort((a: { title: string }, b: { title: string }) => a.title.localeCompare(b.title));
          for (const entry of items) {
            const item = document.createElement("winui-list-view-item");
            item.setAttribute("value", entry.title);
            item.textContent = entry.title;
            // The sample's item template uses SystemControlForegroundAltHighBrush (white).
            item.style.color = "#fff";
            list.append(item);
          }
        });
    }
  }

  const scroll = names.get("scrollView");
  const second = scroll?.parentElement?.querySelector<ParallaxHost>("winui-parallax-view");
  if (scroll && second) second.source = scroll;
}
