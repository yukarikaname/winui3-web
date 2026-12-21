// The value shapes of a pruned XBF dump, and the properties every element shares.
//
// tools/sample-json.mjs writes the tree: { t: type, p: properties, c: children }. An enum is
// { e }, a thickness is { m }, a themed resource is { r }; everything else is a plain JS value.

/** An x:Bind on one attribute: a path, its mode, and whether a converter stands in between. */
export interface BindingSpec {
  path: string;
  mode: string;
  converter?: boolean;
}

export interface XbfNode {
  t: string;
  p: Record<string, unknown>;
  c: XbfNode[];
  /** x:Name, which is how bindings name their source. */
  n?: string;
  /** Bindings on this element, keyed by the attribute they fill. */
  b?: Record<string, BindingSpec>;
}

export interface XbfFile {
  roots: XbfNode[];
}

export const isNode = (value: unknown): value is XbfNode =>
  typeof value === "object" && value !== null && typeof (value as XbfNode).t === "string";

export const isNodeList = (value: unknown): value is XbfNode[] =>
  Array.isArray(value) && value.length > 0 && value.every(isNode);

/** A one-or-many property: XAML writes a single child when there is only one. */
export const nodeList = (value: unknown): XbfNode[] => {
  if (isNode(value)) return [value];
  return isNodeList(value) ? value : [];
};

export const num = (node: XbfNode, name: string): number | undefined => {
  const value = node.p[name];
  return typeof value === "number" ? value : undefined;
};

export const str = (node: XbfNode, name: string): string => {
  const value = node.p[name];
  return typeof value === "string" ? value : "";
};

export const flag = (node: XbfNode, name: string): boolean | undefined => {
  const value = node.p[name];
  return typeof value === "boolean" ? value : undefined;
};

/** Enums keep their ordinal; 0/1/2/3 follow Left/Top, Center, Right/Bottom, Stretch. */
export const enumValue = (node: XbfNode, name: string): number | undefined => {
  const value = node.p[name] as { e?: number } | undefined;
  return value && typeof value.e === "number" ? value.e : undefined;
};

/** "#AARRGGBB" is XAML's order; CSS writes "#RRGGBBAA". */
export function color(value: string): string {
  if (!/^#[0-9a-fA-F]{8}$/.test(value)) return value;
  return "#" + value.slice(3) + value.slice(1, 3);
}

/** "0.5,.25" -- the bounding-box fraction pairs StartPoint/Center carry. */
function point(value: unknown): [number, number] | null {
  if (typeof value !== "string") return null;
  const parts = value.split(",").map(Number);
  return parts.length >= 2 && parts.every(Number.isFinite) ? [parts[0], parts[1]] : null;
}

/** The stops' CSS list: colors through color(), a theme-resource stop through its token. */
function gradientStops(brush: XbfNode): string {
  return nodeList(brush.p.GradientStops)
    .map((stop) => {
      const offset = Number(((num(stop, "Offset") ?? 0) * 100).toFixed(2)) || 0;
      const value = stop.p.Color;
      let stopColor: string;
      if (typeof value === "string") stopColor = color(value);
      else {
        const token = resourceKey(stop, "Color") ? BRUSH[resourceKey(stop, "Color")] : undefined;
        stopColor = token ? `var(${token})` : "transparent";
      }
      return `${stopColor} ${offset}%`;
    })
    .join(", ");
}

/** A gradient brush node becomes the CSS gradient: the RadialGradientBrush page's
    rectangle fills with one, the ImplicitTransition page's with another. */
export function gradientCss(brush: XbfNode): string {
  const stops = gradientStops(brush);
  if (!stops) return "";
  if (brush.t === "LinearGradientBrush") {
    /* StartPoint/EndPoint are bounding-box fractions; a CSS angle runs clockwise from
       "to top", so the direction vector maps through atan2(dx, -dy). */
    const start = point(brush.p.StartPoint) ?? [0, 0];
    const end = point(brush.p.EndPoint) ?? [1, 1];
    const angle = (Math.atan2(end[0] - start[0], -(end[1] - start[1])) * 180) / Math.PI;
    return `linear-gradient(${(((angle % 360) + 360) % 360).toFixed(1)}deg, ${stops})`;
  }
  /* RadialGradientBrush: CSS keeps one focus point, XAML keeps Center and
     GradientOrigin -- the gradient visibly radiates from GradientOrigin, so that is
     the position, with the brush's radii as the ellipse sizes. */
  const origin = point(brush.p.GradientOrigin) ?? point(brush.p.Center) ?? [0.5, 0.5];
  const rx = (num(brush, "RadiusX") ?? 0.5) * 100;
  const ry = (num(brush, "RadiusY") ?? 0.5) * 100;
  return `radial-gradient(${rx.toFixed(1)}% ${ry.toFixed(1)}% at ${(origin[0] * 100).toFixed(1)}% ${(origin[1] * 100).toFixed(1)}%, ${stops})`;
}

function thicknessValues(node: XbfNode, name: string): number[] | undefined {
  const value = node.p[name] as { m?: number[] } | undefined;
  return value && Array.isArray(value.m) ? value.m : undefined;
}

/**
 * Margin, Padding and BorderThickness are Thickness. The dump keeps XAML's order: four values
 * are left, top, right, bottom; two values are left/right and top/bottom; one value is used all
 * around (StringConversions.cpp, ThicknessFromString). CSS writes the sides top, right, bottom,
 * left, so expand to the four sides first and reorder -- joining the dump straight through
 * rotated every asymmetric margin by 90 degrees.
 */
export function thicknessBox(node: XbfNode, name: string): string {
  const parts = thicknessValues(node, name);
  if (!parts?.length) {
    const value = num(node, name);
    return value === undefined ? "" : value + "px";
  }
  const [left, top = left, right = left, bottom = top] = parts;
  return [top, right, bottom, left].map((part) => part + "px").join(" ");
}

/**
 * CornerRadius is not a Thickness: four values are topLeft, topRight, bottomRight, bottomLeft
 * (CornerRadius.cpp, CornerRadiusFromString), which is the CSS border-radius order, so the
 * dump's order joins straight through.
 */
export function box(node: XbfNode, name: string): string {
  const parts = thicknessValues(node, name);
  if (parts) return parts.map((part) => part + "px").join(" ");
  const value = num(node, name);
  return value === undefined ? "" : value + "px";
}

/* CornerRadius resources the dump keeps as references; the values are the framework's,
   identical in every theme dictionary (CornerRadius_themeresources.xaml:5-6). */
const RADIUS: Record<string, string> = {
  ControlCornerRadius: "4px",
  OverlayCornerRadius: "8px",
};

/** TextBlock styles come from the type ramp; the ramp is what winui-text-block models. */
export const RAMP: Record<string, string> = {
  CaptionTextBlockStyle: "caption",
  BodyTextBlockStyle: "body",
  BodyStrongTextBlockStyle: "body-strong",
  BodyLargeTextBlockStyle: "body-large",
  SubtitleTextBlockStyle: "subtitle",
  TitleTextBlockStyle: "title",
  TitleLargeTextBlockStyle: "title-large",
  DisplayTextBlockStyle: "display",
};

export const WEIGHT: Record<string, string> = {
  Normal: "400",
  SemiBold: "600",
  Semibold: "600",
  Bold: "700",
};

export function resourceKey(node: XbfNode, name: string): string {
  const value = node.p[name] as { r?: string } | undefined;
  return value && typeof value.r === "string" ? value.r : "";
}

/* The theme brushes the sample pages name by resource key. The palette is not vendored here,
   so only the keys the samples actually use are mapped; an unmapped key stays unpainted rather
   than guessing a colour. Acrylic keys become the material layer instead of a flat colour. */
const BRUSH: Record<string, string> = {
  AccentFillColorDefaultBrush: "--winui-accent",
  AccentFillColorSecondaryBrush: "--winui-accent",
  AccentTextFillColorPrimaryBrush: "--winui-text-on-accent",
  ButtonBackground: "--winui-button-background",
  CardBackgroundFillColorDefaultBrush: "--winui-card-fill",
  CardBackgroundFillColorSecondaryBrush: "--winui-solid-tertiary",
  CardStrokeColorDefaultBrush: "--winui-card-stroke",
  ControlFillColorDefaultBrush: "--winui-control-fill-default",
  ControlStrokeColorDefaultBrush: "--winui-control-stroke-default",
  ControlStrongStrokeColorDefaultBrush: "--winui-control-strong-stroke-default",
  DividerStrokeColorDefaultBrush: "--winui-divider",
  ExpanderContentBackground: "--winui-card-fill",
  FlyoutBackgroundThemeBrush: "--winui-card-fill",
  LayerFillColorAltBrush: "--winui-solid-base",
  SolidBackgroundFillColorBaseBrush: "--winui-solid-base",
  SubtleFillColorTertiaryBrush: "--winui-subtle-fill-tertiary",
  SurfaceStrokeColorDefaultBrush: "--winui-surface-stroke",
  SystemAccentColor: "--winui-accent",
  SystemFillColorCautionBrush: "--winui-caution",
  SystemFillColorCriticalBackgroundBrush: "--winui-critical-background",
  SystemFillColorSuccess: "--winui-success",
  SystemFillColorSuccessBrush: "--winui-success",
  TextControlBorderBrush: "--winui-text-control-border",
  TextFillColorPrimaryBrush: "--winui-text-primary",
  TextFillColorSecondaryBrush: "--winui-text-secondary",
  TextOnAccentFillColorPrimaryBrush: "--winui-text-on-accent",
  TextOnAccentFillColorSecondaryBrush: "--winui-text-on-accent",
};

/** Paints a brush-valued property: a literal colour, a mapped theme brush, or a material. */
export function paint(
  node: XbfNode,
  el: HTMLElement,
  property: string,
  cssProperty: "background" | "color" | "borderColor" | "fill" | "stroke",
) {
  const value = node.p[property];
  if (typeof value === "string") {
    el.style[cssProperty] = color(value);
    return;
  }
  /* A brush property can hold a gradient brush node -- the dump keeps the brush
     object with its stops, and CSS draws both kinds. */
  if (isNode(value) && (value.t === "LinearGradientBrush" || value.t === "RadialGradientBrush")) {
    const css = gradientCss(value);
    if (css) el.style[cssProperty] = css;
    return;
  }
  const key = resourceKey(node, property);
  if (!key) return;
  /* An acrylic key becomes the material layer instead of a flat colour. Shape Fills go
     through here as backgrounds (the Acrylic page's palette rectangles fill with
     AcrylicInAppFillColorDefaultBrush, AcrylicPage.xaml:74), so the fill case needs no
     separate branch. */
  if (/Acrylic/i.test(key) && cssProperty === "background") {
    el.classList.add("winui-material", "winui-acrylic");
    return;
  }
  const token = BRUSH[key];
  if (token) {
    el.style[cssProperty] = "var(" + token + ")";
  } else {
    /* A brush key the map does not carry -- a page-local resource like XamlResources'
       BackgroundBrush -- is tagged for the resource-refs binder instead of guessed. */
    el.dataset.resourceBrush = key;
    el.dataset.resourceBrushProp = cssProperty;
  }
}

/** The framework properties every element carries. */
export function frame(node: XbfNode, el: HTMLElement) {
  for (const [name, css] of [
    ["Width", "width"],
    ["Height", "height"],
    ["MinWidth", "minWidth"],
    ["MinHeight", "minHeight"],
    ["MaxWidth", "maxWidth"],
    ["MaxHeight", "maxHeight"],
  ] as const) {
    const value = num(node, name);
    if (value !== undefined) {
      el.style[css] = value + "px";
    } else {
      /* A dimension the dump keeps as a resource reference -- the SplitButton page's
         SwatchSize -- is tagged for the resource-refs binder, which knows the value. */
      const ref = resourceKey(node, name);
      if (ref) el.dataset["resource" + name] = ref;
    }
  }
  const margin = thicknessBox(node, "Margin");
  if (margin) el.style.margin = margin;
  const padding = thicknessBox(node, "Padding");
  if (padding) el.style.padding = padding;

  const align = enumValue(node, "HorizontalAlignment");
  el.style.justifySelf = ["left", "center", "right", "stretch"][align ?? 3];
  const vAlign = enumValue(node, "VerticalAlignment");
  el.style.alignSelf = ["start", "center", "end", "stretch"][vAlign ?? 3];

  if (enumValue(node, "Visibility") === 1) el.hidden = true;
  const opacity = num(node, "Opacity");
  if (opacity !== undefined) el.style.opacity = String(opacity);

  paint(node, el, "Background", "background");
  paint(node, el, "Foreground", "color");
  paint(node, el, "BorderBrush", "borderColor");
  const border = thicknessBox(node, "BorderThickness");
  if (border) el.style.borderStyle = "solid";
  if (border) el.style.borderWidth = border;
  const radius = box(node, "CornerRadius") || RADIUS[resourceKey(node, "CornerRadius")];
  if (radius) el.style.borderRadius = radius;
  const zIndex = num(node, "ZIndex");
  if (zIndex !== undefined) {
    el.style.zIndex = String(zIndex);
    el.dataset.zIndex = String(zIndex);
  }
  return el;
}

/**
 * Children live either in the node's resolved list or under a named property
 * (Children/Child/Content). The dump fills both for content controls, so the resolved
 * list wins when it exists; otherwise the same subtree would render twice. Objects the
 * dump resolves into the list but that never draw -- templates, bindings, styles,
 * resource dictionaries, layouts, transitions, converters -- are filtered out first:
 * a lone metadata node used to mask the declared children, which are the ones that
 * exist on screen. ContentIsland's Grid carried a Style in c while its real content
 * sat in p.Children, and the whole page rendered as an empty frame; the RichEditBox
 * panel and the XamlResources grid were the ResourceDictionary cases of the same rule.
 */
export const NON_VISUAL_TYPES = new Set([
  "ResourceDictionary",
  "Style",
  "Binding",
  "DataTemplate",
  "ItemsPanelTemplate",
  "UniformGridLayout",
  "StackLayout",
  "FlowLayout",
  "VariedImageSizeLayout",
  "ActivityFeedLayout",
  "LinedFlowLayout",
  "TransitionCollection",
  "NavigationThemeTransition",
  "SolidColorBrush",
  "TranslateTransform",
  "Color",
  "XamlUICommand",
  "ExplorerItemTemplateSelector",
  "MenuItemTemplateSelector",
  "MyDataTemplateSelector",
  "StringOrIntTemplateSelector",
  "EmptyCollectionToObjectConverter",
  "LottieLogo1",
  "CollectionViewSource",
]);

export function childNodes(node: XbfNode): XbfNode[] {
  const resolved = node.c.filter((child) => !NON_VISUAL_TYPES.has(child.t));
  if (resolved.length) return resolved;
  const out: XbfNode[] = [];
  for (const name of ["Children", "Child", "Content"]) {
    out.push(...nodeList(node.p[name]));
  }
  return out;
}

export function div(className: string): HTMLElement {
  const el = document.createElement("div");
  el.className = className;
  return el;
}

export function kebab(name: string): string {
  return name.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
}
