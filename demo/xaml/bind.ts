// One-way evaluation of the x:Bind expressions the gallery's XAML declares.
//
// The compiled page keeps no binding paths (they live in the connection table, which the
// dump does not decode), so tools/sample-json.mjs reads them from the page's .xaml and
// writes them onto the node under "b". This module resolves those paths against the
// rendered elements and re-runs them when a source control reports a change.
//
// It covers what the samples actually use -- a named control's IsChecked/IsOn/Value, the
// nullable .Value hop, and Equals(x:False) -- and leaves pages bound to code-behind
// properties alone, because there is nothing to resolve them against.

import { isNode, isNodeList, type BindingSpec, type XbfNode } from "./node.js";

type Binding = BindingSpec;

interface Pending {
  el: HTMLElement;
  bindings: Record<string, Binding>;
}

const read = (target: unknown, property: string): unknown => {
  if (target instanceof HTMLElement) {
    switch (property) {
      case "IsChecked":
      case "IsOn":
        return (
          (target as HTMLElement & { checked?: boolean }).checked ?? target.hasAttribute("checked")
        );
      case "Value": {
        const value = (target as HTMLElement & { value?: unknown }).value;
        const numeric =
          typeof value === "number" ? value : Number(value ?? target.getAttribute("value") ?? 0);
        if (Number.isNaN(numeric)) return numeric;
        const host = target as HTMLElement & { min?: number; max?: number };
        const min = Number(host.min ?? target.getAttribute("min") ?? Number.NEGATIVE_INFINITY);
        const max = Number(host.max ?? target.getAttribute("max") ?? Number.POSITIVE_INFINITY);
        return Math.min(max, Math.max(min, numeric));
      }
      case "Text": {
        // A TextBox carries its text in the value property; a TextBlock in textContent.
        const value = (target as HTMLElement & { value?: unknown }).value;
        return typeof value === "string" ? value : (target.textContent ?? "");
      }
      case "Content":
        return target.textContent ?? "";
      case "Orientation":
        return target.getAttribute("orientation") ?? "";
      case "SelectedValue":
        // The combo's property is camelCase and carries no attribute; the generic lookup
        // would miss both.
        return (target as HTMLElement & { selectedValue?: unknown }).selectedValue;
      default: {
        const value = (target as unknown as Record<string, unknown>)[property];
        return value ?? target.getAttribute(property.toLowerCase()) ?? undefined;
      }
    }
  }
  return undefined;
};

const literal = (argument: string): unknown => {
  const value = argument.trim();
  if (value === "x:False") return false;
  if (value === "x:True") return true;
  if (value === "x:null") return null;
  if (/^-?\d+(\.\d+)?$/.test(value)) return Number(value);
  return value.replace(/^['"]|['"]$/g, "");
};

/** Splits "A.B.Equals(x:False)" at the dots that are not inside an argument list. */
function segments(path: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let current = "";
  for (const char of path) {
    if (char === "(") depth += 1;
    if (char === ")") depth -= 1;
    if (char === "." && depth === 0) {
      out.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  out.push(current);
  return out.filter(Boolean);
}

/**
 * The source of a binding path: "(x:Int32)ColumnSpacingSlider.Value" starts at the named
 * slider -- the cast is a type, not part of the name.
 */
function sourceName(path: string): string {
  return segments(path)[0].replace(/^\((?:x:)?[A-Za-z0-9_.:]+\)/, "");
}

function evaluate(path: string, names: Map<string, HTMLElement>): unknown {
  const [, ...rest] = segments(path);
  let value: unknown = names.get(sourceName(path)) ?? undefined;
  if (value === undefined) return undefined;

  for (const segment of rest) {
    const call = /^(\w+)\(([^)]*)\)$/.exec(segment);
    if (call) {
      const [name, arg] = [call[1], call[2]];
      if (name === "Equals") value = value === literal(arg);
      else return undefined;
      continue;
    }
    // Nullable<T>.Value unwraps to the value itself.
    if (segment === "Value" && typeof value !== "object") continue;
    value = read(value, segment);
    if (value === undefined) return undefined;
  }
  return value;
}

const setChecked = (el: HTMLElement, value: unknown) => {
  const checked = Boolean(value);
  (el as HTMLElement & { checked?: boolean }).checked = checked;
  el.toggleAttribute("checked", checked);
};

function apply(el: HTMLElement, property: string, value: unknown): boolean {
  switch (property) {
    case "IsEnabled":
      (el as HTMLElement & { disabled?: boolean }).disabled = !value;
      el.toggleAttribute("disabled", !value);
      return true;
    case "Visibility":
      el.hidden = value === false || value === 1;
      return true;
    case "Text":
    case "Content": {
      if (value === undefined) return false;
      /* A TextBox renders its value property, not its text content; a TextBlock or a
         button label takes the text. */
      const host = el as HTMLElement & { value?: unknown };
      if (typeof host.value === "string") host.value = String(value);
      else el.textContent = String(value);
      return true;
    }
    case "Maximum":
    case "Minimum": {
      const numeric = Number(value);
      if (Number.isNaN(numeric)) return false;
      (el as HTMLElement & { max?: number; min?: number })[property === "Maximum" ? "max" : "min"] =
        numeric;
      return true;
    }
    case "Value": {
      const numeric = Number(value);
      if (Number.isNaN(numeric)) return false;
      (el as HTMLElement & { value?: number }).value = numeric;
      el.setAttribute("value", String(numeric));
      return true;
    }
    case "Width":
    case "Height": {
      const numeric = Number(value);
      if (Number.isNaN(numeric)) return false;
      if (property === "Width") el.style.width = numeric + "px";
      else el.style.height = numeric + "px";
      return true;
    }
    case "StrokeThickness": {
      const numeric = Number(value);
      if (Number.isNaN(numeric)) return false;
      el.style.strokeWidth = numeric + "px";
      el.style.borderWidth = numeric + "px";
      return true;
    }
    case "X1":
    case "X2":
    case "Y1":
    case "Y2": {
      const numeric = Number(value);
      if (Number.isNaN(numeric)) return false;
      el.setAttribute(property.toLowerCase(), String(numeric));
      return true;
    }
    case "RadiusX":
    case "RadiusY": {
      const numeric = Number(value);
      if (Number.isNaN(numeric)) return false;
      const x = property === "RadiusX" ? numeric : Number(el.dataset.radiusX ?? 0);
      const y = property === "RadiusY" ? numeric : Number(el.dataset.radiusY ?? 0);
      el.dataset.radiusX = String(x);
      el.dataset.radiusY = String(y);
      el.style.borderRadius = x + "px " + y + "px";
      el.setAttribute(property === "RadiusX" ? "rx" : "ry", String(numeric));
      return true;
    }
    case "IsOn":
    case "IsChecked":
      setChecked(el, value);
      return true;
    case "IsActive": {
      const active = Boolean(value);
      (el as HTMLElement & { isActive?: boolean }).isActive = active;
      el.setAttribute("is-active", String(active));
      return true;
    }
    case "OverflowContentTarget":
      // A reference to another named element, not a value: link the overflow chain.
      (el as HTMLElement & { overflowContentTarget?: unknown }).overflowContentTarget =
        value as HTMLElement | null;
      return true;
    case "IsAlphaEnabled":
    case "IsAlphaSliderVisible":
    case "IsAlphaTextInputVisible":
    case "IsColorChannelTextInputVisible":
    case "IsColorSliderVisible":
    case "IsHexInputVisible":
    case "IsMoreButtonVisible":
    case "IsItemClickEnabled":
    case "IsReadOnly":
    case "IsClearEnabled":
    case "CanUserResizeColumns":
    case "AllowDrop":
    case "CanDragItems":
    case "CanReorderItems":
    case "IsGroupLabelVisible":
    case "IsOutOfScopeEnabled": {
      // Boolean part switches -- ColorPicker's, GridView's IsItemClickEnabled and its drag
      // trio, CalendarView's group label and out-of-scope marking, TableView's
      // IsReadOnly/CanUserResizeColumns and RatingControl's IsClearEnabled -- arrive as
      // checkbox or toggle booleans and the element carries the same names in camelCase.
      const name = property.charAt(0).toLowerCase() + property.slice(1);
      (el as unknown as Record<string, unknown>)[name] = Boolean(value);
      return true;
    }
    case "IsLightDismissEnabled":
      // Popup's switch; the element calls it light-dismiss (Popup.lightDismiss).
      (el as HTMLElement & { lightDismiss?: boolean }).lightDismiss = Boolean(value);
      return true;
    case "SmallChange":
    case "StepFrequency":
    case "PlaceholderValue": {
      const numeric = Number(value);
      if (Number.isNaN(numeric)) return false;
      const names: Record<string, string> = {
        SmallChange: "smallChange",
        StepFrequency: "stepFrequency",
        PlaceholderValue: "placeholderValue",
      };
      (el as unknown as Record<string, unknown>)[names[property]] = numeric;
      return true;
    }
    case "ColumnSpacing":
    case "RowSpacing":
    case "Spacing": {
      // Panel spacing arrives from a slider; the panels are demo containers styled with gap.
      const numeric = Number(value);
      if (Number.isNaN(numeric)) return false;
      if (property === "ColumnSpacing") el.style.columnGap = numeric + "px";
      else if (property === "RowSpacing") el.style.rowGap = numeric + "px";
      else el.style.gap = numeric + "px";
      return true;
    }
    case "Column":
    case "Row": {
      // Grid.Column/Grid.Row are 0-based attached properties; CSS grid lines are 1-based.
      const numeric = Number(value);
      if (Number.isNaN(numeric)) return false;
      if (property === "Column") el.style.gridColumn = String(numeric + 1);
      else el.style.gridRow = String(numeric + 1);
      return true;
    }
    case "CompactPaneLength":
    case "OpenPaneLength": {
      // SplitView's pane widths live as the custom properties the .x-splitview CSS reads.
      const numeric = Number(value);
      if (Number.isNaN(numeric)) return false;
      el.style.setProperty(
        property === "CompactPaneLength" ? "--compact-pane-length" : "--open-pane-length",
        numeric + "px",
      );
      return true;
    }
    case "Margin": {
      // doubleToThicknessConverter wraps the slider's number as a uniform Thickness.
      const numeric = Number(value);
      if (Number.isNaN(numeric)) return false;
      el.style.margin = numeric + "px";
      return true;
    }
    case "HorizontalOffset":
    case "VerticalOffset": {
      // Popup's placement offsets are the element's own properties.
      const numeric = Number(value);
      if (Number.isNaN(numeric)) return false;
      (el as unknown as Record<string, unknown>)[
        property === "HorizontalOffset" ? "horizontalOffset" : "verticalOffset"
      ] = numeric;
      return true;
    }
    case "FontSize": {
      // TextBlock.FontSize from a slider or combo. winui-text-block manages its own font-size
      // from its property and wipes inline styles, so the property is the way in when the
      // element carries one; anything else takes the inline style.
      const numeric = Number(value);
      if (Number.isNaN(numeric)) return false;
      const host = el as HTMLElement & { fontSize?: string };
      if ("fontSize" in host) host.fontSize = numeric + "px";
      else el.style.fontSize = numeric + "px";
      return true;
    }
    case "CalendarIdentifier": {
      // CalendarView's identifier combo binds the Windows.Globalization calendar name; the
      // element carries the property even though the Gregorian grid renders for all of them.
      (el as HTMLElement & { calendarIdentifier?: string }).calendarIdentifier = String(value);
      return true;
    }
    default:
      return false;
  }
}

/**
 * Runs every binding in the sample and keeps the one-way ones live: a change on the
 * source control re-evaluates the expressions that start at that control.
 */
export function bindSample(nodes: XbfNode[], names: Map<string, HTMLElement>) {
  const pending: Pending[] = [];
  const seen = new Set<XbfNode>();
  const named = new Set<HTMLElement>();
  const collect = (node: XbfNode) => {
    if (seen.has(node)) return;
    seen.add(node);
    const el = node.n ? names.get(node.n) : undefined;
    // The dump serialises content both in the node's list and in its properties, so the
    // same element can be reached twice; its bindings only need running once.
    if (el && node.b && !named.has(el)) {
      named.add(el);
      pending.push({ el, bindings: node.b });
    }
    // Children live in c, in a named property (Panel.Children), or in a content property
    // of a custom control (ControlExample.Example), so all three are walked.
    for (const child of node.c) collect(child);
    for (const value of Object.values(node.p)) {
      if (isNode(value)) collect(value);
      else if (isNodeList(value)) for (const item of value) collect(item);
    }
  };
  for (const node of nodes) collect(node);

  const live: Array<{
    el: HTMLElement;
    sources: Set<HTMLElement>;
    bindings: Array<[string, Binding]>;
  }> = [];
  for (const entry of pending) {
    if (!entry.el) continue;
    /* A converter sits between value and attribute; the sample's converters are not ported.
       The dump carries only two, and both are identity for our purposes -- SplitView's
       IsPaneOpen through nullableBooleanToBooleanConverter (the page binder links it) and
       TextBlock's Margin through doubleToThicknessConverter, which wraps a number as a
       uniform Thickness. Only Margin survives the filter. */
    const bindings = Object.entries(entry.bindings).filter(
      ([property, binding]) => !binding.converter || property === "Margin",
    );
    const sources = new Set<HTMLElement>();
    for (const [property, binding] of bindings) {
      const value = evaluate(binding.path, names);
      if (value === undefined) continue;
      if (!apply(entry.el, property, value)) continue;
      if (binding.mode === "OneTime") continue;
      const source = names.get(sourceName(binding.path));
      if (source) sources.add(source);
    }
    if (sources.size) live.push({ el: entry.el, sources, bindings });
  }

  const refresh = (source: EventTarget) => {
    for (const entry of live) {
      if (!entry.sources.has(source as HTMLElement)) continue;
      for (const [property, binding] of entry.bindings) {
        const value = evaluate(binding.path, names);
        if (value !== undefined) apply(entry.el, property, value);
      }
    }
  };

  for (const source of new Set(live.flatMap((entry) => [...entry.sources]))) {
    for (const name of ["change", "input", "toggled", "selection-change"]) {
      source.addEventListener(name, () => refresh(source));
    }
  }

  /* TwoWay bindings write the target's value back on edit -- the samples'
     UpdateSourceTrigger is PropertyChanged, so every input round-trips. Writing the
     source's value property does not fire its events, so the round trip cannot loop. */
  for (const entry of live) {
    for (const [property, binding] of entry.bindings) {
      if (binding.mode !== "TwoWay") continue;
      const source = names.get(sourceName(binding.path));
      if (!source) continue;
      entry.el.addEventListener("input", () => {
        const value = read(entry.el, property);
        const host = source as HTMLElement & { value?: unknown };
        if (typeof host.value === "string") host.value = String(value ?? "");
        else apply(source, property, value);
      });
    }
  }
}
