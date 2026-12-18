import { div, frame, isNode, num, type XbfNode } from "./xaml/node.js";

function padding(style: CSSStyleDeclaration, side: "Left" | "Right" | "Top" | "Bottom") {
  return parseFloat(style[("padding" + side) as "paddingLeft"]) || 0;
}

/** LayoutPanel hosts the published FeaturedTileLayout instead of treating it as a visual child. */
export function renderLayoutPanel(node: XbfNode): HTMLElement {
  const panel = div("x-border x-layout-panel");
  frame(node, panel);
  const layout = node.p.Layout;
  panel.dataset.layout = "featured";
  panel.dataset.spacing = String(isNode(layout) ? (num(layout, "Spacing") ?? 0) : 0);
  return panel;
}

/** FeaturedTileLayout.Measure/ArrangeOverride and the Gallery's StackLayout alternative. */
export function bindLayoutPanel(names: Map<string, HTMLElement>) {
  const panel = names.get("LayoutPanel1");
  if (!panel) return;
  const example = panel.closest(".x-example");
  const slider = example?.querySelector("winui-slider") as
    (HTMLElement & { value: number }) | undefined;
  const radios = [...(example?.querySelectorAll("winui-radio-button") ?? [])];
  let signature = "";
  const children = [...panel.children] as HTMLElement[];
  const desired = new Map(
    children.map((child) => {
      const value = parseFloat(child.style.height);
      return [child, Number.isFinite(value) ? value : child.getBoundingClientRect().height];
    }),
  );

  const arrange = () => {
    const style = getComputedStyle(panel);
    const left = padding(style, "Left");
    const right = padding(style, "Right");
    const top = padding(style, "Top");
    const bottom = padding(style, "Bottom");
    const width = Math.max(0, panel.clientWidth - left - right);
    const spacing = Number(panel.dataset.spacing ?? 0);
    const featured = panel.dataset.layout !== "stack";
    const nextSignature = [width, spacing, featured, children.length].join(":");
    if (nextSignature === signature) return;
    signature = nextSignature;

    const column = Math.max(0, (width - spacing) / 2);
    let y = 0;
    const place = (child: HTMLElement, x: number, top: number, w: number, height: number) => {
      child.style.position = "absolute";
      child.style.left = left + x + "px";
      child.style.top = top + "px";
      child.style.width = w + "px";
      child.style.height = height + "px";
      child.style.boxSizing = "border-box";
    };
    const height = (child: HTMLElement) => desired.get(child) ?? 0;
    if (featured && children.length) {
      const featuredHeight = height(children[0]);
      place(children[0], 0, 0, width, featuredHeight);
      y = featuredHeight;
      for (let index = 1; index < children.length; index += 2) {
        y += spacing;
        const rowHeight =
          index + 1 < children.length
            ? Math.max(height(children[index]), height(children[index + 1]))
            : height(children[index]);
        place(children[index], 0, y, column, rowHeight);
        if (index + 1 < children.length) {
          place(children[index + 1], column + spacing, y, column, rowHeight);
        }
        y += rowHeight;
      }
    } else {
      for (const child of children) {
        const childHeight = height(child);
        place(child, 0, y, width, childHeight);
        y += childHeight + spacing;
      }
      if (children.length) y -= spacing;
    }
    const borderY =
      (parseFloat(style.borderTopWidth) || 0) + (parseFloat(style.borderBottomWidth) || 0);
    panel.style.height = top + y + bottom + borderY + "px";
  };

  const resize = new ResizeObserver(arrange);
  resize.observe(panel);
  slider?.addEventListener("input", () => {
    panel.dataset.spacing = String(slider.value);
    signature = "";
    arrange();
  });
  slider?.addEventListener("change", () => {
    panel.dataset.spacing = String(slider.value);
    signature = "";
    arrange();
  });
  for (const radio of radios) {
    radio.addEventListener("checked", () => {
      panel.dataset.layout = radio.dataset.tag === "Stack" ? "stack" : "featured";
      signature = "";
      arrange();
    });
  }
  arrange();
}
