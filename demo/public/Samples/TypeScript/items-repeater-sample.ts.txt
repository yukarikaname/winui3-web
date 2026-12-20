import { WinUIItemsRepeater } from "../src/items/items-repeater.js";
import { itemsRepeaterData } from "./items-repeater-data.generated.js";
import { bindRecipeSample } from "./items-repeater-recipes.js";
import {
  barTemplate,
  categoryTemplate,
  colorTemplate,
  flowTemplate,
  makeBar,
  mixedTemplate,
  numberTemplate,
  type BarTemplate,
} from "./items-repeater-templates.js";

type Repeater = WinUIItemsRepeater;
type Radio = HTMLElement & { checked: boolean };
type Slider = HTMLElement & { value: number };
type Combo = HTMLElement & { selectedIndex: number };

function colorButton(event: Event): HTMLElement | undefined {
  return event
    .composedPath()
    .find(
      (target): target is HTMLElement =>
        target instanceof HTMLElement && target.matches("winui-button[data-color]"),
    );
}

function radio(group: ParentNode | null, tag: string, action: () => void) {
  if (!group) return;
  for (const item of group.querySelectorAll<Radio>("winui-radio-button")) {
    if (item.getAttribute("tag") === tag) item.addEventListener("checked", action);
  }
}

/** ItemsRepeaterPage.xaml.cs:154-234, Add/Remove and the three Bar layouts. */
function bindBasic(names: Map<string, HTMLElement>) {
  const repeater = names.get("repeater") as Repeater | undefined;
  if (!repeater) return;
  let bars = itemsRepeaterData.initialBars.map(makeBar);
  let additions = 0;
  repeater.viewport = repeater.parentElement;
  repeater.verticalCacheLength = 0;
  repeater.horizontalCacheLength = 0;
  const apply = (kind: BarTemplate) => {
    repeater.spacing = 8;
    repeater.itemTemplate = (value) => barTemplate(value as ReturnType<typeof makeBar>, kind);
    if (kind === "HorizontalBarTemplate") {
      repeater.layout = "stack";
      repeater.style.maxWidth = itemsRepeaterData.maxLength + 12 + "px";
    } else if (kind === "VerticalBarTemplate") {
      repeater.layout = "horizontal";
      repeater.style.maxWidth = "6000px";
    } else {
      repeater.layout = "uniform-grid";
      repeater.columns = 0;
      repeater.itemWidth = itemsRepeaterData.maxLength / 6;
      repeater.itemHeight = itemsRepeaterData.maxLength / 6;
      repeater.style.maxWidth = "540px";
    }
    repeater.items = [...bars];
  };
  names.get("AddBtn")?.addEventListener("click", () => {
    const lengths = itemsRepeaterData.randomBars;
    bars = [...bars, makeBar(lengths[additions++ % lengths.length])];
    const remove = names.get("DeleteBtn") as (HTMLElement & { disabled: boolean }) | undefined;
    if (remove) remove.disabled = false;
    repeater.items = [...bars];
  });
  names.get("DeleteBtn")?.addEventListener("click", () => {
    bars = bars.slice(1);
    const remove = names.get("DeleteBtn") as (HTMLElement & { disabled: boolean }) | undefined;
    if (remove) remove.disabled = bars.length === 0;
    repeater.items = [...bars];
  });
  const group = names.get("VStackBtn")?.parentElement ?? null;
  radio(group, "VerticalStackLayout", () => apply("HorizontalBarTemplate"));
  radio(group, "HorizontalStackLayout", () => apply("VerticalBarTemplate"));
  radio(group, "UniformGridLayout", () => apply("CircularTemplate"));
  apply("HorizontalBarTemplate");
}

/** ItemsRepeaterPage.xaml.cs:239-258 and ActivityFeedLayout.cs:134-253. */
function bindNumbers(names: Map<string, HTMLElement>) {
  const repeater = names.get("repeater2") as Repeater | undefined;
  if (!repeater) return;
  repeater.viewport = names.get("scrollViewer") ?? repeater.parentElement;
  repeater.items = [...itemsRepeaterData.numbers];
  repeater.itemTemplate = (value) => numberTemplate(Number(value));
  repeater.spacing = 12;
  repeater.lineSpacing = 12;
  repeater.columns = 0;
  repeater.itemWidth = 108;
  repeater.itemHeight = 108;
  repeater.minItemWidth = 108;
  repeater.minItemHeight = 108;
  const apply = (layout: string) => {
    repeater.layout = layout === "UniformGridLayout2" ? "uniform-grid" : "activity-feed";
    repeater.dataset.layout = layout;
  };
  const example = repeater.closest(".x-example");
  radio(example, "UniformGridLayout2", () => apply("UniformGridLayout2"));
  radio(example, "MyFeedLayout", () => apply("MyFeedLayout"));
  apply("MyFeedLayout");
}

/** FlowLayout.cpp:426-429: Horizontal flow has a vertical scroll orientation. */
function bindFlow(names: Map<string, HTMLElement>) {
  const repeater = names.get("FlowRepeater") as Repeater | undefined;
  const scroller = names.get("FlowScrollViewer");
  if (!repeater || !scroller) return;
  const output = names.get("RealizedCountText");
  repeater.viewport = scroller;
  repeater.items = [...itemsRepeaterData.flowItems];
  repeater.itemTemplate = (value) => flowTemplate(String(value));
  repeater.layout = "flow";
  repeater.orientation = "Horizontal";
  repeater.columns = 0;
  repeater.itemWidth = 96;
  repeater.itemHeight = 64;
  repeater.spacing = 8;
  repeater.lineSpacing = 8;
  let queued = false;
  const updateCount = () => {
    if (queued) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      if (output) {
        output.textContent = `Realized elements: ${repeater.realizedElementCount} of ${itemsRepeaterData.flowItems.length}`;
      }
    });
  };
  repeater.addEventListener("element-prepared", updateCount);
  repeater.addEventListener("element-clearing", updateCount);
  scroller.addEventListener("scroll", updateCount, { passive: true });
  const example = repeater.closest(".x-example");
  radio(example, "Horizontal", () => {
    repeater.orientation = "Horizontal";
    scroller.style.overflowX = "hidden";
    scroller.style.overflowY = "auto";
  });
  radio(example, "Vertical", () => {
    repeater.orientation = "Vertical";
    scroller.style.overflowX = "auto";
    scroller.style.overflowY = "hidden";
  });
  const alignment = example?.querySelector<Combo>(".x-example-options winui-combo-box");
  alignment?.addEventListener("selection-change", () => {
    repeater.lineAlignment = ["Start", "Center", "SpaceBetween", "SpaceEvenly"][
      alignment.selectedIndex
    ];
  });
  const sliders = example?.querySelectorAll<Slider>(".x-example-options winui-slider") ?? [];
  sliders[0]?.addEventListener("input", () => {
    repeater.spacing = sliders[0].value;
  });
  sliders[1]?.addEventListener("input", () => {
    repeater.lineSpacing = sliders[1].value;
  });
  updateCount();
  requestAnimationFrame(updateCount);
}

function bindCollections(names: Map<string, HTMLElement>) {
  const mixed = names.get("MixedTypeRepeater") as Repeater | undefined;
  if (mixed) {
    mixed.items = [...itemsRepeaterData.mixed];
    mixed.itemTemplate = (value) => mixedTemplate(value as string | number);
    mixed.layout = "uniform-grid";
    mixed.columns = 0;
    mixed.itemWidth = 200;
    mixed.itemHeight = 200;
    mixed.minItemWidth = 200;
    mixed.minItemHeight = 200;
  }
  const nested = names.get("outerRepeater") as Repeater | undefined;
  if (nested) {
    nested.items = [...itemsRepeaterData.categories];
    nested.itemTemplate = (value) =>
      categoryTemplate(value as (typeof itemsRepeaterData.categories)[number]);
  }
}

/** ItemsRepeaterPage.xaml.cs:342-421 and 496-519: center scaling, selection and Home/End. */
function bindColors(names: Map<string, HTMLElement>) {
  const repeater = names.get("animatedScrollRepeater") as Repeater | undefined;
  const scroller = names.get("Animated_ScrollViewer");
  const rectangle = names.get("colorRectangle");
  if (!repeater || !scroller || !rectangle) return;
  repeater.viewport = scroller;
  repeater.items = [...itemsRepeaterData.colors];
  repeater.itemTemplate = (value) => colorTemplate(String(value));
  let previousIndex = -1;
  let selected: HTMLElement | null = null;
  let frame = 0;
  const scale = () => {
    frame = 0;
    const viewport = scroller.getBoundingClientRect();
    const center = viewport.top + viewport.height / 2;
    for (const item of repeater.renderRoot.querySelectorAll<HTMLElement>(".repeater-item")) {
      const button = item.querySelector<HTMLElement>("winui-button");
      if (!button) continue;
      const bounds = item.getBoundingClientRect();
      const distance = Math.abs(center - (bounds.top + bounds.height / 2));
      const value = 1 - distance * (0.25 / (viewport.height / 2));
      button.style.transform = `scale(${value})`;
    }
  };
  const queueScale = () => {
    if (!frame) frame = requestAnimationFrame(scale);
  };
  scroller.addEventListener("scroll", queueScale, { passive: true });
  repeater.addEventListener("element-prepared", queueScale);
  repeater.addEventListener("click", (event) => {
    const button = colorButton(event);
    if (!button) return;
    const color = button.dataset.color!;
    rectangle.style.background = color;
    rectangle.setAttribute("aria-label", "ColorRectangle");
    if (selected) selected.setAttribute("aria-label", selected.dataset.color!);
    button.setAttribute("aria-label", color + " , selected");
    selected = button;
  });
  repeater.addEventListener("focusin", (event) => {
    const button = colorButton(event);
    if (!button) return;
    previousIndex = repeater.getElementIndex(button);
    const item = button.closest<HTMLElement>(".repeater-item")!;
    const itemBounds = item.getBoundingClientRect();
    const viewportBounds = scroller.getBoundingClientRect();
    const top =
      scroller.scrollTop +
      itemBounds.top -
      viewportBounds.top -
      (scroller.clientHeight - itemBounds.height) / 2;
    scroller.scrollTo({ top, behavior: "smooth" });
    queueScale();
  });
  repeater.addEventListener("keydown", async (event) => {
    if (event.key !== "Home" && event.key !== "End") return;
    event.preventDefault();
    const index = event.key === "Home" ? 0 : itemsRepeaterData.colors.length - 1;
    if (index === previousIndex) return;
    scroller.scrollTo({ top: index === 0 ? 0 : scroller.scrollHeight });
    // The scroll event rebuilds the realized range asynchronously; settle frames before focus.
    for (let attempt = 0; attempt < 30; attempt++) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
      await repeater.updateComplete;
      const button = repeater.tryGetElement(index)?.querySelector<HTMLElement>("winui-button");
      if (button) {
        button.focus();
        return;
      }
    }
  });
  requestAnimationFrame(scale);
}

/** The page's code-behind entry point; every sample receives its actual bound collection. */
export function bindItemsRepeaterSample(names: Map<string, HTMLElement>) {
  bindBasic(names);
  bindNumbers(names);
  bindFlow(names);
  bindCollections(names);
  bindColors(names);
  bindRecipeSample(names);
}
