import { WinUIItemsRepeater } from "../src/items/items-repeater.js";
import { itemsRepeaterData, type RepeaterRecipe } from "./items-repeater-data.generated.js";

export type Bar = {
  Length: number;
  MaxLength: number;
  Height: number;
  MaxHeight: number;
  Diameter: number;
  MaxDiameter: number;
};
export type BarTemplate = "HorizontalBarTemplate" | "VerticalBarTemplate" | "CircularTemplate";
export type NestedCategory = {
  CategoryName: string;
  CategoryItems: string[];
};

/** ItemsRepeaterPage.xaml.cs Bar: Height=length/4 and Diameter=length/6. */
export function makeBar(length: number): Bar {
  const maximum = itemsRepeaterData.maxLength;
  return {
    Length: length,
    MaxLength: maximum,
    Height: length / 4,
    MaxHeight: maximum / 4,
    Diameter: length / 6,
    MaxDiameter: maximum / 6,
  };
}

function box(parent: HTMLElement, className = ""): HTMLDivElement {
  const element = document.createElement("div");
  if (className) element.className = className;
  parent.append(element);
  return element;
}

/** ItemsRepeaterPage.xaml:14-49, the three Bar DataTemplates. */
export function barTemplate(bar: Bar, kind: BarTemplate): HTMLElement {
  const root = document.createElement("div");
  root.dataset.template = kind;
  root.style.background = "var(--winui-legacy-chrome-low)";
  const value = box(root, "x-repeater-bar-value");
  value.style.background = "var(--winui-accent)";
  if (kind === "HorizontalBarTemplate") {
    root.style.width = bar.MaxLength + "px";
    root.style.height = "24px";
    Object.assign(value.style, { width: bar.Length + "px", height: "24px" });
  } else if (kind === "VerticalBarTemplate") {
    root.style.width = "48px";
    root.style.height = bar.MaxHeight + "px";
    Object.assign(value.style, { width: "48px", height: bar.Height + "px" });
  } else {
    Object.assign(root.style, {
      position: "relative",
      display: "grid",
      placeItems: "center",
      width: bar.MaxDiameter + "px",
      height: bar.MaxDiameter + "px",
      margin: "auto",
      borderRadius: "50%",
    });
    Object.assign(value.style, {
      position: "absolute",
      width: bar.Diameter + "px",
      height: bar.Diameter + "px",
      borderRadius: "50%",
    });
  }
  return root;
}

/** MyDataTemplateSelector: even numbers use Normal, odd numbers Accent. */
export function numberTemplate(value: number): HTMLElement {
  const root = document.createElement("div");
  root.className = "x-repeater-number";
  root.dataset.value = String(value);
  root.textContent = String(value);
  Object.assign(root.style, {
    display: "grid",
    placeItems: "center",
    width: "100%",
    height: "100%",
    background: value % 2 === 0 ? "var(--winui-legacy-chrome-medium)" : "var(--winui-accent)",
    color: value % 2 === 0 ? "var(--winui-text-primary)" : "var(--winui-legacy-chrome-white)",
  });
  return root;
}

/** FlowItemTemplate: ControlFillColorDefaultBrush, 1px stroke and ControlCornerRadius. */
export function flowTemplate(label: string): HTMLElement {
  const root = document.createElement("div");
  root.className = "x-repeater-flow-item";
  root.textContent = label;
  Object.assign(root.style, {
    display: "grid",
    placeItems: "center",
    width: "96px",
    height: "64px",
    border: "1px solid var(--winui-control-stroke-default)",
    borderRadius: "4px",
    background: "var(--winui-control-fill-default)",
  });
  return root;
}

function stringTemplate(value: string): HTMLElement {
  const root = document.createElement("div");
  root.className = "x-repeater-string";
  Object.assign(root.style, {
    margin: "10px",
    padding: "10px",
    minWidth: "0",
    background: "var(--winui-accent)",
    color: "var(--winui-legacy-chrome-white)",
    textAlign: "center",
    overflowWrap: "anywhere",
    whiteSpace: "normal",
  });
  root.textContent = value;
  return root;
}

/** StringOrIntTemplateSelector selects on the item's runtime type, not its content. */
export function mixedTemplate(value: string | number): HTMLElement {
  if (typeof value === "string") return stringTemplate(value);
  const root = document.createElement("div");
  root.className = "x-repeater-integer";
  Object.assign(root.style, {
    display: "grid",
    placeItems: "center",
    margin: "10px",
    padding: "10px",
    minHeight: "calc(100% - 20px)",
    background: "var(--winui-legacy-chrome-medium)",
    fontSize: "28px",
    lineHeight: "36px",
    fontWeight: "600",
  });
  root.textContent = String(value);
  return root;
}

/** CategoryTemplate owns a real nested horizontal ItemsRepeater. */
export function categoryTemplate(category: NestedCategory): HTMLElement {
  const root = document.createElement("section");
  const title = document.createElement("h2");
  title.textContent = category.CategoryName;
  Object.assign(title.style, {
    margin: "0",
    padding: "8px",
    fontSize: "28px",
    lineHeight: "36px",
    fontWeight: "600",
  });
  const repeater = new WinUIItemsRepeater();
  repeater.className = "x-repeater-nested";
  repeater.layout = "horizontal";
  repeater.items = [...category.CategoryItems];
  repeater.itemTemplate = (value) => stringTemplate(String(value));
  root.append(title, repeater);
  return root;
}

/** The animated scrolling template is a stretched Button whose Background binds to its text. */
export function colorTemplate(color: string): HTMLElement {
  const button = document.createElement("winui-button");
  button.textContent = color;
  button.dataset.color = color;
  button.setAttribute("aria-label", color);
  Object.assign(button.style, {
    display: "flex",
    width: "100%",
    background: color,
    color: "var(--winui-text-on-accent)",
    transformOrigin: "center",
  });
  return button;
}

/** RecipeTemplate, including the newline-prefixed Ingredients string from the C# model. */
export function recipeTemplate(recipe: RepeaterRecipe): HTMLElement {
  const root = document.createElement("article");
  root.className = "x-repeater-recipe";
  root.dataset.recipe = String(recipe.Num);
  root.dataset.ingredients = String(recipe.IngList.length);
  Object.assign(root.style, {
    display: "block",
    margin: "5px",
    border: "1px solid var(--winui-control-stroke-default)",
    background: "var(--winui-legacy-base-low)",
  });
  const header = box(root, "x-repeater-recipe-number");
  header.textContent = String(recipe.Num);
  Object.assign(header.style, {
    height: "75px",
    margin: "8px",
    padding: "12px",
    background: recipe.Color,
    color: "var(--winui-legacy-alt-high)",
    opacity: "0.8",
    fontSize: "35px",
    textAlign: "center",
  });
  const name = box(root, "x-repeater-recipe-name");
  name.textContent = recipe.Name;
  Object.assign(name.style, {
    margin: "0 10px 0 15px",
    fontSize: "28px",
    lineHeight: "36px",
    fontWeight: "600",
    overflowWrap: "anywhere",
  });
  const ingredients = box(root, "x-repeater-recipe-ingredients");
  ingredients.textContent = recipe.Ingredients;
  Object.assign(ingredients.style, {
    margin: "0 15px 15px",
    whiteSpace: "pre-line",
  });
  return root;
}
