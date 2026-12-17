import { childNodes, frame, isNode, num, paint, str, type XbfNode } from "./xaml/node.js";

function svg(node: XbfNode, name: string): SVGElement {
  const el = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  el.dataset.shape = name;
  el.style.overflow = "visible";
  paint(node, el as unknown as HTMLElement, "Fill", "fill");
  paint(node, el as unknown as HTMLElement, "Stroke", "stroke");
  const thickness = num(node, "StrokeThickness");
  if (thickness !== undefined) el.style.strokeWidth = thickness + "px";
  frame(node, el as unknown as HTMLElement);
  return el;
}

function point(value: string, fallback: [number, number] = [0, 0]): [number, number] {
  const values = value.split(/[ ,]+/).filter(Boolean).map(Number);
  return values.length >= 2 && values.every(Number.isFinite) ? [values[0], values[1]] : fallback;
}

function geometry(node: XbfNode): SVGElement | null {
  if (node.t === "LineGeometry") {
    const el = document.createElementNS("http://www.w3.org/2000/svg", "line");
    const [x1, y1] = point(str(node, "StartPoint"));
    const [x2, y2] = point(str(node, "EndPoint"));
    el.setAttribute("x1", String(x1));
    el.setAttribute("y1", String(y1));
    el.setAttribute("x2", String(x2));
    el.setAttribute("y2", String(y2));
    return el;
  }
  if (node.t === "EllipseGeometry") {
    const el = document.createElementNS("http://www.w3.org/2000/svg", "ellipse");
    const [cx, cy] = point(str(node, "Center"));
    el.setAttribute("cx", String(cx));
    el.setAttribute("cy", String(cy));
    el.setAttribute("rx", String(num(node, "RadiusX") ?? 0));
    el.setAttribute("ry", String(num(node, "RadiusY") ?? 0));
    return el;
  }
  if (node.t === "RectangleGeometry") {
    const el = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    el.dataset.geometryRect = "true";
    // tools/geometry.py restores Rect="30,55 100 30", truncated by this XBF dump.
    el.setAttribute("x", "0");
    el.setAttribute("y", "0");
    el.setAttribute("width", "0");
    el.setAttribute("height", "0");
    return el;
  }
  return null;
}

function geometryGroup(node: XbfNode): SVGGElement {
  const group = document.createElementNS("http://www.w3.org/2000/svg", "g");
  group.setAttribute("fill-rule", node.p.FillRule ? "evenodd" : "nonzero");
  for (const child of childNodes(node)) {
    const shape = geometry(child);
    if (shape) group.append(shape);
  }
  return group;
}

/** SVG equivalents for the Shape and Line Gallery samples. */
export function renderSvgShape(node: XbfNode): HTMLElement | null {
  if (node.t === "GeometryGroup") return geometryGroup(node) as unknown as HTMLElement;
  if (["LineGeometry", "EllipseGeometry", "RectangleGeometry"].includes(node.t)) {
    return geometry(node) as unknown as HTMLElement;
  }

  const el = svg(node, node.t.toLowerCase());
  if (node.t === "Line") {
    const line = document.createElementNS("http://www.w3.org/2000/svg", "line");
    for (const property of ["X1", "Y1", "X2", "Y2"]) {
      line.setAttribute(property.toLowerCase(), String(num(node, property) ?? 0));
    }
    el.append(line);
  } else if (node.t === "Polyline" || node.t === "Polygon") {
    const shape = document.createElementNS("http://www.w3.org/2000/svg", node.t.toLowerCase());
    shape.setAttribute("points", str(node, "Points"));
    el.append(shape);
  } else if (node.t === "Path") {
    const data = node.p.Data;
    if (typeof data === "string") {
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("d", data);
      el.append(path);
    } else if (isNode(data) && data.t === "GeometryGroup") {
      el.append(geometryGroup(data));
    }
  } else {
    return null;
  }
  return el as unknown as HTMLElement;
}
