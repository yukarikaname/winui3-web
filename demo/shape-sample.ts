import { geometryGroupRect } from "./geometry-values.js";

type SliderHost = HTMLElement & { value: number; min: number; max: number };
type ToggleHost = HTMLElement & { checked: boolean };

function slider(names: Map<string, HTMLElement>, name: string, apply: (value: number) => void) {
  const element = names.get(name) as SliderHost | undefined;
  if (!element) return;
  const update = () => {
    const value = Math.min(element.max, Math.max(element.min, element.value));
    element.value = value;
    apply(value);
  };
  element.addEventListener("input", update);
  element.addEventListener("change", update);
  update();
}

function stroke(element: Element | null, value: number) {
  (element as SVGElement | null)?.style.setProperty("stroke-width", value + "px");
}

function dimension(element: HTMLElement | null, property: "width" | "height", value: number) {
  if (element) element.style[property] = value + "px";
}

function radius(element: HTMLElement | null, property: "RadiusX" | "RadiusY", value: number) {
  if (!element) return;
  const x = property === "RadiusX" ? value : Number(element.dataset.radiusX ?? 0);
  const y = property === "RadiusY" ? value : Number(element.dataset.radiusY ?? 0);
  element.dataset.radiusX = String(x);
  element.dataset.radiusY = String(y);
  element.style.borderRadius = `${x}px ${y}px`;
}

function pointsVisibility(example: HTMLElement | undefined, toggle: ToggleHost | undefined) {
  if (!example || !toggle) return;
  const update = () => {
    for (const point of example.querySelectorAll<HTMLElement>('[data-z-index="1"]')) {
      point.hidden = !toggle.checked;
    }
  };
  toggle.addEventListener("toggled", update);
  update();
}

/** Explicit bindings for ShapePage.xaml and LinePage.xaml, whose shapes have no x:Name. */
export function bindShapeSample(names: Map<string, HTMLElement>) {
  const ellipseExample = names.get("Example1");
  const ellipse = ellipseExample?.querySelector<HTMLElement>('.x-shape[data-shape="ellipse"]');
  if (ellipse) {
    slider(names, "slider1", (value) => dimension(ellipse, "height", value));
    slider(names, "slider2", (value) => dimension(ellipse, "width", value));
    slider(names, "slider3", (value) => stroke(ellipse, value));
  }

  const rectangleExample = names.get("Example2");
  const rectangle = rectangleExample?.querySelector<HTMLElement>(
    '.x-shape[data-shape="rectangle"]',
  );
  if (rectangle) {
    slider(names, "recSlider1", (value) => dimension(rectangle, "height", value));
    slider(names, "recSlider2", (value) => dimension(rectangle, "width", value));
    slider(names, "recSlider3", (value) => stroke(rectangle, value));
    slider(names, "recSlider4", (value) => radius(rectangle, "RadiusY", value));
    slider(names, "recSlider5", (value) => radius(rectangle, "RadiusX", value));
  }

  const polygonExample = names.get("Example3");
  const polygon = polygonExample?.querySelector('svg[data-shape="polygon"]');
  if (polygon) slider(names, "polySlider1", (value) => stroke(polygon, value));
  pointsVisibility(polygonExample, names.get("ToggleSwitchPoly") as ToggleHost);

  const lineExample = names.get("Example4");
  const line = lineExample?.querySelector('svg[data-shape="line"] line');
  if (line) {
    for (const [name, attribute] of [
      ["lineSlider1", "x1"],
      ["lineSlider2", "y1"],
      ["lineSlider3", "x2"],
      ["lineSlider4", "y2"],
    ] as const) {
      slider(names, name, (value) => line.setAttribute(attribute, String(value)));
    }
    slider(names, "lineSlider5", (value) => stroke(line, value));
  }

  const polylineExample = names.get("Example5");
  const polyline = polylineExample?.querySelector('svg[data-shape="polyline"]');
  if (polyline) slider(names, "polyLineSlider1", (value) => stroke(polyline, value));
  pointsVisibility(polylineExample, names.get("ToggleSwitch2") as ToggleHost);

  const pathExample = names.get("Example6");
  const path = pathExample?.querySelector('svg[data-shape="path"]');
  if (path) slider(names, "pathSlider1", (value) => stroke(path, value));
  pointsVisibility(pathExample, names.get("ToggleSwitch") as ToggleHost);

  const groupExample = names.get("Example7");
  const groupEllipse = groupExample?.querySelector("ellipse");
  if (groupEllipse) {
    slider(names, "geogroupslider1", (value) => groupEllipse.setAttribute("rx", String(value)));
    slider(names, "geogroupslider2", (value) => groupEllipse.setAttribute("ry", String(value)));
  }
  const rect = groupExample?.querySelector("rect[data-geometry-rect]");
  if (rect) {
    rect.setAttribute("x", String(geometryGroupRect.x));
    rect.setAttribute("y", String(geometryGroupRect.y));
    rect.setAttribute("width", String(geometryGroupRect.width));
    rect.setAttribute("height", String(geometryGroupRect.height));
  }
}
