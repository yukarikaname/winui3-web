import { assetUrl } from "./base.js";

/* FlipViewPage.xaml.cs:19-25 -- Example2's FlipView binds the first three control groups
   of ControlInfoDataSource, and the ItemTemplate pairs each item's 36px illustration
   (Stretch Uniform) with a 60px #A5FFFFFF band carrying the title in black (FlipViewPage.xaml:
   38-75). TitleTextBlockStyle is not defined in the gallery checkout, so the title takes the
   demo's title ramp. The demo already ships the catalogue, so the binder fetches it and
   fills the page's empty flip view -- the one without declared items. */
type FlipHost = HTMLElement & {
  items: unknown[];
  itemTemplate: string | ((data: unknown) => unknown);
};

export function bindFlipViewSample(root: HTMLElement) {
  const gallery = [...root.querySelectorAll<HTMLElement>("winui-flip-view")].find(
    (flip) =>
      flip.querySelectorAll("winui-flip-view-item").length === 0 &&
      /* The PipsPager page's Gallery pairs with its pips and fills from its own binder;
         the bound example here stands alone. */
      !flip.parentElement?.querySelector("winui-pips-pager"),
  );
  if (!gallery) return;
  void fetch(assetUrl("controls.json"))
    .then((response) => response.json())
    .then(
      (catalog: { groups: Array<{ items: Array<{ title: string; image: string | null }> }> }) => {
        if (!gallery.isConnected) return;
        const host = gallery as FlipHost;
        host.items = catalog.groups.slice(0, 3).flatMap((group) => group.items);
        host.itemTemplate = (data) => {
          const item = data as { title: string; image: string | null };
          const grid = document.createElement("div");
          Object.assign(grid.style, {
            display: "grid",
            gridTemplateRows: "1fr auto",
            width: "400px",
            maxWidth: "100%",
            height: "180px",
          });
          const image = document.createElement("img");
          if (item.image) image.src = assetUrl(item.image);
          image.alt = "";
          Object.assign(image.style, {
            width: "36px",
            height: "auto",
            alignSelf: "center",
            justifySelf: "center",
            objectFit: "contain",
          });
          const band = document.createElement("div");
          Object.assign(band.style, {
            height: "60px",
            background: "#A5FFFFFF",
            display: "grid",
            placeItems: "center",
            color: "#000000",
          });
          const title = document.createElement("winui-text-block");
          title.setAttribute("size", "title");
          title.textContent = item.title;
          band.append(title);
          grid.append(image, band);
          return grid;
        };
      },
    )
    .catch(() => {});
}
