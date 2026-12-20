// GridViewPage.xaml fills its grids from code-behind Collections and swaps templates from
// radio buttons; the dump keeps neither. This binder publishes the same generated data the
// ItemsView samples use (CustomDataObject.GetDataObjects) and wires the page's options: the
// template radios, the flow-direction toggle, the selection mode combo and the outputs the
// ItemClick/SelectionChanged handlers write.
import { assetUrl } from "./base.js";
import { itemsViewData } from "./items-view-data.generated.js";

type DataObject = (typeof itemsViewData)[number];
type GridViewHost = HTMLElement & {
  flowDirection: string;
  selectionMode: string;
};

/** The type ramp the templates' TextBlock styles resolve through (tokens.css). */
const FONTS = {
  body: "var(--winui-text-body) / var(--winui-leading-body)",
  caption: "var(--winui-text-caption) / var(--winui-leading-caption)",
  subtitle: "var(--winui-text-subtitle) / var(--winui-leading-subtitle)",
  title: "var(--winui-text-title) / var(--winui-leading-title)",
} as const;

function item(title: string): HTMLElement {
  const el = document.createElement("winui-list-view-item");
  el.dataset.title = title;
  el.setAttribute("aria-label", title);
  return el;
}

function image(source: string, styles: Record<string, string>): HTMLImageElement {
  const img = document.createElement("img");
  img.src = assetUrl(source);
  img.alt = "";
  Object.assign(img.style, { display: "block", ...styles });
  return img;
}

/** ImageTemplate: a 190x130 UniformToFill image. */
function imageTemplate(data: DataObject): HTMLElement {
  const el = item(data.Title);
  el.append(image(data.ImageLocation, { width: "190px", height: "130px", objectFit: "cover" }));
  return el;
}

/** IconTextTemplate: the 18px icon, the title beside it and the description under it. */
function iconTextTemplate(data: DataObject): HTMLElement {
  const el = item(data.Title);
  const container = document.createElement("div");
  Object.assign(container.style, {
    display: "grid",
    gridTemplateColumns: "18px minmax(0, 1fr)",
    columnGap: "8px",
    width: "280px",
    minHeight: "160px",
  });
  container.append(image(data.ImageLocation, { width: "18px", height: "18px", marginTop: "4px" }));
  const text = document.createElement("div");
  const title = document.createElement("span");
  title.textContent = data.Title;
  Object.assign(title.style, { display: "block", font: FONTS.body });
  const description = document.createElement("span");
  description.textContent = data.Description;
  Object.assign(description.style, {
    display: "block",
    marginTop: "4px",
    font: FONTS.caption,
    overflow: "hidden",
    whiteSpace: "nowrap",
    textOverflow: "ellipsis",
  });
  text.append(title, description);
  container.append(text);
  el.append(container);
  return el;
}

/** ImageTextTemplate: the 100px image beside the title, the views and likes captions. */
function imageTextTemplate(data: DataObject): HTMLElement {
  const el = item(data.Title);
  const container = document.createElement("div");
  Object.assign(container.style, {
    display: "grid",
    gridTemplateColumns: "auto minmax(0, 1fr)",
    width: "280px",
  });
  container.append(image(data.ImageLocation, { height: "100px", objectFit: "fill" }));
  const text = document.createElement("div");
  Object.assign(text.style, { margin: "0 0 8px 8px" });
  const title = document.createElement("span");
  title.textContent = data.Title;
  Object.assign(title.style, { display: "block", margin: "0 0 8px", font: FONTS.subtitle });
  const views = document.createElement("span");
  views.textContent = `${data.Views} Views`;
  Object.assign(views.style, { display: "block", font: FONTS.caption });
  const likes = document.createElement("span");
  likes.textContent = `${data.Likes} Likes`;
  Object.assign(likes.style, { display: "block", font: FONTS.caption });
  text.append(title, views, likes);
  container.append(text);
  el.append(container);
  return el;
}

/** TextTemplate: the title alone in the title style. */
function textTemplate(data: DataObject): HTMLElement {
  const el = item(data.Title);
  const title = document.createElement("span");
  title.textContent = data.Title;
  Object.assign(title.style, {
    display: "block",
    margin: "8px 0 0 8px",
    font: FONTS.title,
    width: "240px",
  });
  el.append(title);
  return el;
}

const TEMPLATES: Record<string, (data: DataObject) => HTMLElement> = {
  ImageTemplate: imageTemplate,
  IconTextTemplate: iconTextTemplate,
  ImageTextTemplate: imageTextTemplate,
  TextTemplate: textTemplate,
};

/** ImageOverlayTemplate: the image with the caption bar, styled in gallery.css. */
function overlayTemplate(data: DataObject): HTMLElement {
  const el = item(data.Title);
  const container = document.createElement("div");
  container.className = "x-grid-overlay";
  const img = document.createElement("img");
  img.src = assetUrl(data.ImageLocation);
  img.alt = "";
  container.append(img);
  const bar = document.createElement("div");
  bar.className = "bar";
  const title = document.createElement("span");
  title.textContent = data.Title;
  const likes = document.createElement("span");
  likes.className = "likes";
  likes.textContent = `${data.Likes} Likes`;
  bar.append(title, likes);
  container.append(bar);
  el.append(container);
  return el;
}

/**
 * StyledGrid's ItemsPanel is an ItemsWrapGrid with MaximumRowsOrColumns 3 and its
 * ItemContainerStyle margin 5 is rewritten by the NumberBoxes: ColumnSpace/RowSpace set the
 * item margins and WrapItemCount the per-row count. The wrap grid is modelled with a width
 * that fits exactly N item boxes, so the flex wrap breaks at the right place, and the
 * container gap is zeroed because the margins replace it.
 */
function bindStyledGrid(names: Map<string, HTMLElement>) {
  const grid = names.get("StyledGrid") as GridViewHost | undefined;
  if (!grid) return;
  grid.style.setProperty("--grid-gap", "0px");
  grid.replaceChildren(...itemsViewData.slice(0, 8).map(overlayTemplate));
  const column = names.get("ColumnSpace") as (HTMLElement & { value: number }) | undefined;
  const row = names.get("RowSpace") as (HTMLElement & { value: number }) | undefined;
  const wrap = names.get("WrapItemCount") as (HTMLElement & { value: number }) | undefined;
  const apply = () => {
    const col = column?.value ?? 5;
    const rows = row?.value ?? 5;
    const count = wrap?.value ?? 3;
    for (const el of grid.querySelectorAll<HTMLElement>("winui-list-view-item")) {
      el.style.margin = `${rows}px ${col}px ${rows}px ${col}px`;
    }
    grid.style.width = count * (100 + 2 * col) + "px";
  };
  for (const box of [column, row, wrap]) box?.addEventListener("change", apply);
  apply();
}

export function bindGridViewSample(names: Map<string, HTMLElement>) {
  /* GridViewPage.xaml.cs calls GetDataObjects() without the includeAllItems flag, so the
     grids carry the first eight of the thirteen published objects. */
  const pageItems = itemsViewData.slice(0, 8);
  bindStyledGrid(names);
  const basic = names.get("BasicGridView") as GridViewHost | undefined;
  const content = names.get("ContentGridView") as GridViewHost | undefined;
  if (basic) basic.replaceChildren(...pageItems.map(imageTemplate));
  if (!content) return;
  const fill = (template: (data: DataObject) => HTMLElement) =>
    content.replaceChildren(...pageItems.map(template));
  // The page's radio starts on Image, which is what the dump's ItemTemplate resolves to.
  fill(TEMPLATES.ImageTemplate);

  const example = content.closest<HTMLElement>(".x-example");
  // ItemTemplate_Checked swaps the grid's template for the radio's Tag.
  for (const radio of example?.querySelectorAll("winui-radio-button") ?? []) {
    radio.addEventListener("checked", () => {
      const template = TEMPLATES[radio.getAttribute("tag") ?? "ImageTemplate"];
      if (template) fill(template);
    });
  }
  // FlowDirectionCheckBox_Click flips the grid's flow.
  const flip = [...(example?.querySelectorAll("winui-toggle-button") ?? [])].find((button) =>
    (button.textContent ?? "").includes("Reverse FlowDirection"),
  );
  flip?.addEventListener("click", () => {
    content.flowDirection =
      content.flowDirection === "right-to-left" ? "left-to-right" : "right-to-left";
  });
  // The SelectionMode combo has no name; it is the only combo in the example's options.
  const mode = example?.querySelector("winui-combo-box") as
    (HTMLElement & { selectedIndex: number }) | null;
  mode?.addEventListener("selection-change", () => {
    content.selectionMode =
      ["None", "Single", "Multiple", "Extended"][mode.selectedIndex] ?? "Single";
  });

  // The ItemClick/SelectionChanged handlers write the outputs; the IsItemClickEnabled
  // checkbox's handler clears the output when it is toggled.
  const clickOutput = names.get("ClickOutput");
  const clickOutput0 = names.get("ClickOutput0");
  const selectionOutput = names.get("SelectionOutput");
  const clicked = (event: Event) => {
    const detail = (event as CustomEvent<{ item: HTMLElement }>).detail;
    return `You clicked ${detail?.item?.dataset.title ?? ""}.`;
  };
  content.addEventListener("item-click", (event) => {
    if (clickOutput) clickOutput.textContent = clicked(event);
  });
  basic?.addEventListener("item-click", (event) => {
    if (clickOutput0) clickOutput0.textContent = clicked(event);
  });
  names.get("ItemClickCheckBox")?.addEventListener("click", () => {
    if (clickOutput) clickOutput.textContent = "";
  });
  content.addEventListener("selection-change", (event) => {
    const detail = (event as CustomEvent<number | number[]>).detail;
    const count = Array.isArray(detail) ? detail.length : detail >= 0 ? 1 : 0;
    if (selectionOutput) selectionOutput.textContent = `You have selected ${count} item(s).`;
  });
}
