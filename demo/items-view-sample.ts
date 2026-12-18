import { assetUrl } from "./base.js";
import { itemsViewData } from "./items-view-data.generated.js";
import { computeLinedFlowLayout } from "./lined-flow.js";

type DataObject = (typeof itemsViewData)[number];
type ItemsHost = HTMLElement & {
  items: DataObject[];
  itemTemplate: (data: DataObject) => HTMLElement;
  layout: string;
  columns: number;
  minColumnSpacing: number;
  minRowSpacing: number;
  selectionMode: string;
  isItemInvokedEnabled: boolean;
  readonly selectedItems: HTMLElement[];
  readonly updateComplete: Promise<void>;
};

function imageCard(item: DataObject, basic: boolean): HTMLElement {
  const container = document.createElement("div");
  container.className = "x-image-item";
  container.setAttribute("aria-label", item.Title);
  Object.assign(container.style, {
    position: "relative",
    display: "block",
    width: basic ? "200px" : "150px",
    height: basic ? "140px" : "100%",
    overflow: "hidden",
  });
  const image = document.createElement("img");
  image.src = assetUrl(item.ImageLocation);
  image.alt = item.Title;
  Object.assign(image.style, {
    display: "block",
    width: basic ? "calc(100% - 8px)" : "100%",
    height: basic ? "calc(100% - 8px)" : "100%",
    margin: basic ? "4px" : "0",
    objectFit: "cover",
  });
  container.append(image);
  if (!basic) {
    const caption = document.createElement("div");
    Object.assign(caption.style, {
      position: "absolute",
      insetInline: "0",
      bottom: "0",
      display: "flex",
      flexDirection: "column",
      height: "40px",
      padding: "1px 5px",
      background: "var(--winui-control-strong-fill)",
      color: "#fff",
      opacity: "0.75",
    });
    const title = document.createElement("span");
    title.textContent = item.Title;
    const likes = document.createElement("span");
    likes.style.fontSize = "12px";
    likes.style.lineHeight = "16px";
    likes.textContent = `${item.Likes} Likes`;
    caption.append(title, likes);
    container.append(caption);
  }
  return container;
}

/** ItemsViewPage.xaml.cs: the Basic and UniformGrid examples' data and output messages. */
export function bindItemsViewSample(names: Map<string, HTMLElement>) {
  const basic = names.get("BasicItemsView") as ItemsHost | undefined;
  if (basic) {
    basic.items = [...itemsViewData];
    basic.itemTemplate = (item) => imageCard(item, true);
    basic.addEventListener("item-invoked", (event) => {
      const item = (event as CustomEvent<DataObject>).detail;
      const output = names.get("tblBasicInvokeOutput");
      if (output) output.textContent = `You invoked ${item.Title}.`;
    });
  }

  const selection = names.get("SwappableSelectionModesItemsView") as ItemsHost | undefined;
  if (selection) {
    selection.items = [...itemsViewData];
    selection.itemTemplate = (item) => imageCard(item, false);
    selection.layout = "uniform-grid";
    selection.columns = 3;
    selection.minColumnSpacing = 5;
    selection.minRowSpacing = 5;
    const invoked = names.get("tblInvocationOutput");
    const selected = names.get("tblSelectionOutput");
    selection.addEventListener("item-invoked", (event) => {
      const item = (event as CustomEvent<DataObject>).detail;
      if (invoked) invoked.textContent = `You invoked ${item.Title}.`;
    });
    selection.addEventListener("selection-change", () => {
      const count = selection.selectedItems.length;
      if (selected) selected.textContent = `You have selected ${count} item(s).`;
    });
    const mode = names.get("cmbSelectionMode") as
      (HTMLElement & { selectedIndex: number }) | undefined;
    mode?.addEventListener("selection-change", () => {
      selection.selectionMode = ["None", "Single", "Multiple", "Extended"][mode.selectedIndex];
    });
    const enabled = names.get("chkIsItemInvokedEnabled") as
      (HTMLElement & { checked: boolean }) | undefined;
    enabled?.addEventListener("change", () => {
      if (invoked) invoked.textContent = "";
      selection.isItemInvokedEnabled = enabled.checked;
    });
  }

  const swappable = names.get("SwappableLayoutsItemsView") as ItemsHost | undefined;
  if (swappable) bindSwappableLayouts(swappable, names);
}

function stackCard(item: DataObject): HTMLElement {
  const container = document.createElement("div");
  Object.assign(container.style, {
    display: "grid",
    gridTemplateColumns: "24px minmax(0, 1fr)",
    columnGap: "8px",
    width: "480px",
    minHeight: "80px",
    maxHeight: "100px",
  });
  container.setAttribute("aria-label", item.Title);
  const image = document.createElement("img");
  image.src = assetUrl(item.ImageLocation);
  image.alt = item.Title;
  Object.assign(image.style, {
    width: "24px",
    height: "16px",
    marginTop: "4px",
    objectFit: "cover",
  });
  const title = document.createElement("strong");
  title.textContent = item.Title;
  const description = document.createElement("span");
  description.textContent = item.Description;
  Object.assign(description.style, {
    gridColumn: "2",
    fontSize: "12px",
    lineHeight: "16px",
    display: "-webkit-box",
    WebkitBoxOrient: "vertical",
    WebkitLineClamp: "2",
    overflow: "hidden",
  });
  container.append(image, title, description);
  return container;
}

/** ItemsViewPage.xaml.cs: all three layout options and their LinedFlowLayout settings. */
function bindSwappableLayouts(view: ItemsHost, names: Map<string, HTMLElement>) {
  const example = view.closest(".x-example");
  const linedOptions = names.get("spLinedFlowLayoutOptions");
  const stackOptions = names.get("spStackLayoutOptions");
  const uniformOptions = names.get("spUniformGridLayoutOptions");
  const lineHeightInput = names.get("nbLineSpacing") as
    (HTMLElement & { value: number }) | undefined;
  const minItemInput = names.get("nbMinItemSpacing") as
    (HTMLElement & { value: number }) | undefined;
  const stackInput = names.get("nbSpacing") as (HTMLElement & { value: number }) | undefined;
  const columnInput = names.get("nbMinColumnSpacing") as
    (HTMLElement & { value: number }) | undefined;
  const rowInput = names.get("nbMinRowSpacing") as (HTMLElement & { value: number }) | undefined;
  const maximumInput = names.get("nbMaximumRowsOrColumns") as
    (HTMLElement & { value: number }) | undefined;
  const small = names.get("rbSmallLineHeight");
  const large = names.get("rbLargeLineHeight");
  let mode = "LinedFlowLayout";
  let lineHeight = 160;
  let lineSpacing = 5;
  let minItemSpacing = 5;
  const observer = new ResizeObserver(() => schedule());
  let pending: AbortController | undefined;

  view.items = [...itemsViewData];
  const elements = () => [
    ...(view.shadowRoot?.querySelectorAll<HTMLElement>("winui-list-view-item") ?? []),
    ...view.querySelectorAll<HTMLElement>("winui-list-view-item"),
  ];
  const apply = async () => {
    pending?.abort();
    const pendingLayout = (pending = new AbortController());
    view.layout =
      mode === "LinedFlowLayout"
        ? "lined-flow"
        : mode === "UniformGridLayout"
          ? "uniform-grid"
          : "stack";
    view.itemTemplate = mode === "StackLayout" ? stackCard : (item) => imageCard(item, false);
    view.columns = maximumInput?.value ?? 3;
    view.minColumnSpacing = columnInput?.value ?? 5;
    view.minRowSpacing = mode === "StackLayout" ? (stackInput?.value ?? 5) : (rowInput?.value ?? 5);
    if (linedOptions) linedOptions.hidden = mode !== "LinedFlowLayout";
    if (stackOptions) stackOptions.hidden = mode !== "StackLayout";
    if (uniformOptions) uniformOptions.hidden = mode !== "UniformGridLayout";
    await view.updateComplete;
    const container = view.shadowRoot?.querySelector<HTMLElement>(".items");
    const items = elements();
    for (const item of items) {
      Object.assign(item.style, { position: "", left: "", top: "", width: "", height: "" });
    }
    if (!container) return;
    Object.assign(container.style, { position: "", height: "", display: "" });
    container.style.gap = view.minRowSpacing + "px " + view.minColumnSpacing + "px";
    if (mode !== "LinedFlowLayout") return;

    const ratios = await Promise.all(
      items.map(async (item) => {
        const image = item.querySelector("img");
        if (!image) return 1;
        try {
          await image.decode();
          return image.naturalWidth > 0 && image.naturalHeight > 0
            ? image.naturalWidth / image.naturalHeight
            : 1;
        } catch {
          return 1;
        }
      }),
    );
    if (pendingLayout.signal.aborted || mode !== "LinedFlowLayout") return;
    const rectangles = computeLinedFlowLayout(
      ratios.map((aspectRatio) => ({ aspectRatio, minWidth: 70 })),
      view.clientWidth,
      lineHeight,
      lineSpacing,
      minItemSpacing,
    );
    Object.assign(container.style, { position: "relative", display: "block", gap: "0px" });
    for (const rect of rectangles) {
      const item = items[rect.index];
      if (!item) continue;
      Object.assign(item.style, {
        position: "absolute",
        left: rect.x + "px",
        top: rect.y + "px",
        width: rect.width + "px",
        height: rect.height + "px",
      });
    }
    const last = rectangles[rectangles.length - 1];
    container.style.height = last ? last.y + lineHeight + "px" : "0px";
  };
  const schedule = () => void apply();
  for (const radio of example?.querySelectorAll("winui-radio-button") ?? []) {
    const content = radio.textContent?.trim();
    if (["LinedFlowLayout", "UniformGridLayout", "StackLayout"].includes(content ?? "")) {
      radio.addEventListener("checked", () => {
        mode = content!;
        schedule();
      });
    }
  }
  small?.addEventListener("checked", () => {
    lineHeight = 80;
    view.scrollTop = 0;
    schedule();
  });
  large?.addEventListener("checked", () => {
    lineHeight = 160;
    view.scrollTop = 0;
    schedule();
  });
  lineHeightInput?.addEventListener("value-changed", () => {
    lineSpacing = lineHeightInput.value;
    view.scrollTop = 0;
    schedule();
  });
  minItemInput?.addEventListener("value-changed", () => {
    minItemSpacing = minItemInput.value;
    view.scrollTop = 0;
    schedule();
  });
  for (const input of [stackInput, columnInput, rowInput, maximumInput]) {
    input?.addEventListener("value-changed", schedule);
  }
  observer.observe(view);
  schedule();
}
