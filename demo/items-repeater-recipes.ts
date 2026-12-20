import { WinUIItemsRepeater } from "../src/items/items-repeater.js";
import { itemsRepeaterData, type RepeaterRecipe } from "./items-repeater-data.generated.js";
import { recipeTemplate } from "./items-repeater-templates.js";

type Rect = { x: number; y: number; width: number; height: number };

/** VariedImageSizeLayout.cs: fixed 200px columns, cached bounds and shortest-column placement. */
class VariedImageSizeLayout {
  private bounds: Rect[] = [];
  private elements = new Map<number, HTMLElement>();
  private offsets: number[] = [];
  private availableWidth = -1;
  private frame = 0;
  private surface = document.createElement("div");

  constructor(
    private host: WinUIItemsRepeater,
    private scroller: HTMLElement,
    private items: RepeaterRecipe[],
  ) {
    this.surface.className = "x-recipe-surface";
    Object.assign(this.surface.style, { position: "relative", display: "block" });
    this.host.append(this.surface);
    this.scroller.style.overflowAnchor = "none";
    this.scroller.addEventListener("scroll", () => this.schedule(), { passive: true });
    new ResizeObserver(() => this.schedule()).observe(this.host);
    new ResizeObserver(() => this.schedule()).observe(this.scroller);
    this.reset(items);
  }

  reset(items: RepeaterRecipe[]) {
    this.items = items;
    this.bounds = [];
    this.elements.clear();
    this.surface.replaceChildren();
    this.availableWidth = -1;
    this.schedule();
  }

  private schedule() {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.update();
    });
  }

  private create(index: number): HTMLElement {
    const element = document.createElement("div");
    element.className = "x-recipe-item";
    element.setAttribute("role", "listitem");
    element.dataset.index = String(index);
    element.dataset.key = String(this.items[index].Num);
    element.style.position = "absolute";
    element.style.width = "200px";
    element.append(recipeTemplate(this.items[index]));
    return element;
  }

  private lowestColumn(): { column: number; offset: number } {
    let column = 0;
    for (let index = 1; index < this.offsets.length; index++) {
      if (this.offsets[index] < this.offsets[column]) column = index;
    }
    return { column, offset: this.offsets[column] ?? 0 };
  }

  private measureNext() {
    const index = this.bounds.length;
    const element = this.create(index);
    element.style.visibility = "hidden";
    this.surface.append(element);
    const height = element.getBoundingClientRect().height;
    element.remove();
    const { column, offset } = this.lowestColumn();
    this.bounds.push({ x: column * 200, y: offset, width: 200, height });
    this.offsets[column] = offset + height;
  }

  private rebuildColumns() {
    const width = this.host.clientWidth;
    if (width === this.availableWidth) return;
    this.availableWidth = width;
    const columns = Math.max(1, Math.floor(width / 200));
    this.offsets = Array.from({ length: columns }, () => 0);
    // UpdateCachedBounds keeps measured heights and only recomputes their columns and offsets.
    for (const rect of this.bounds) {
      const { column, offset } = this.lowestColumn();
      rect.x = column * 200;
      rect.y = offset;
      this.offsets[column] = offset + rect.height;
    }
  }

  private update() {
    if (!this.host.isConnected || !this.host.clientWidth) return;
    this.rebuildColumns();
    const viewportHeight = this.scroller.clientHeight;
    // ViewportManager's default two viewport lengths amount to one viewport on each side.
    const top = Math.max(0, this.scroller.scrollTop - viewportHeight);
    const bottom = this.scroller.scrollTop + viewportHeight * 2;
    while (this.bounds.length < this.items.length && this.lowestColumn().offset < bottom) {
      this.measureNext();
    }
    let first = this.bounds.findIndex((rect) => rect.y < bottom && rect.y + rect.height > top);
    if (first < 0) first = 0;
    let last = first;
    while (last + 1 < this.bounds.length && this.bounds[last + 1].y < bottom) last++;
    last = Math.min(last, this.bounds.length - 1, this.items.length - 1);

    const wanted = new Set<number>();
    const fragment = document.createDocumentFragment();
    for (let index = first; index <= last; index++) {
      const rect = this.bounds[index];
      if (!rect) continue;
      wanted.add(index);
      let element = this.elements.get(index);
      if (!element) {
        element = this.create(index);
        this.elements.set(index, element);
      }
      Object.assign(element.style, {
        visibility: "visible",
        left: rect.x + "px",
        top: rect.y + "px",
        width: rect.width + "px",
        height: rect.height + "px",
      });
      fragment.append(element);
    }
    for (const [index, element] of this.elements) {
      if (!wanted.has(index)) {
        element.remove();
        this.elements.delete(index);
      }
    }
    this.surface.append(fragment);
    this.surface.style.width = this.availableWidth + "px";
    this.surface.style.height = Math.max(0, ...this.offsets) + "px";
    this.host.dataset.realizedElements = String(this.elements.size);
    this.host.dataset.resultCount = String(this.items.length);
  }
}

/** ItemsRepeaterPage.xaml.cs:457-494, filtering, stable sorting and the notification string. */
export function bindRecipeSample(names: Map<string, HTMLElement>) {
  const repeater = names.get("VariedImageSizeRepeater") as WinUIItemsRepeater | undefined;
  const input = names.get("FilterRecipes") as (HTMLElement & { value: string }) | undefined;
  if (!repeater || !input) return;
  const scroller = repeater.parentElement;
  if (!scroller) return;
  // The XAML Grid publishes Height=600. Use that resolved row height: a percentage ScrollViewer
  // inside the fallback host would instead grow with its own surface and never virtualize.
  const tracker = names.get("tracker");
  if (tracker) tracker.style.height = "100%";
  scroller.style.height = tracker?.parentElement?.style.height || "600px";
  let descending = false;
  const layout = new VariedImageSizeLayout(repeater, scroller, [...itemsRepeaterData.recipes]);
  const announcer = document.createElement("div");
  announcer.className = "x-recipe-announcer";
  announcer.setAttribute("role", "status");
  announcer.setAttribute("aria-live", "polite");
  Object.assign(announcer.style, {
    position: "absolute",
    width: "1px",
    height: "1px",
    overflow: "hidden",
    clipPath: "inset(50%)",
  });
  repeater.append(announcer);
  const update = () => {
    const query = input.value;
    const filtered = itemsRepeaterData.recipes.filter((recipe) =>
      recipe.Ingredients.toLocaleLowerCase().includes(query.toLocaleLowerCase()),
    );
    filtered.sort((left, right) =>
      descending
        ? right.IngList.length - left.IngList.length
        : left.IngList.length - right.IngList.length,
    );
    layout.reset(filtered);
    announcer.textContent = `Filtered recipes, ${filtered.length} results.`;
  };
  input.addEventListener("input", update);
  const example = repeater.closest(".x-example");
  for (const button of example?.querySelectorAll("winui-button") ?? []) {
    if (button.textContent?.trim() === "Least to most") {
      button.addEventListener("click", () => {
        if (!descending) return;
        descending = false;
        update();
      });
    } else if (button.textContent?.trim() === "Most to least") {
      button.addEventListener("click", () => {
        if (descending) return;
        descending = true;
        update();
      });
    }
  }
}
