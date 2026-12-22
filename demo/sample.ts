// Render the sample content of an item page from the gallery's compiled XBF.
//
// A sample page is XAML, but the app ships it compiled, and openwasdk's xbf dump already
// resolves that into a typed tree (tools/sample-json.mjs prunes it into public/samples/).
// This module maps the element types onto the components in src/, so the detail page shows
// the sample itself instead of a hand-copied approximation.

import { symbols } from "../src/internal/symbols.js";
import { iconPaths } from "../src/internal/icons.generated.js";
import { iconMarkup } from "../src/internal/icons.js";
import { assetUrl } from "./base.js";
import {
  RAMP,
  box,
  childNodes,
  color,
  paint,
  div,
  enumValue,
  flag,
  frame,
  isNode,
  kebab,
  nodeList,
  num,
  resourceKey,
  str,
  type XbfFile,
  type XbfNode,
} from "./xaml/node.js";

export type { XbfFile, XbfNode } from "./xaml/node.js";

import { bindSample } from "./xaml/bind.js";
import { bindImplicitTransition } from "./implicit-transition.js";
import { bindTitleBarSample } from "./title-bar-sample.js";
import { bindNavigationViewSample } from "./navigation-view-sample.js";
import { bindParallaxSample } from "./parallax-sample.js";
import { bindShapeSample } from "./shape-sample.js";
import { bindListViewSample } from "./list-view-sample.js";
import { renderCopyButton, renderSampleCodePresenter } from "./code-presenter.js";
import {
  bindColorContrast,
  renderColorSelector,
  renderInlineColorPicker,
} from "./color-selectors.js";
import { bindSystemBackdrop } from "./backdrop-sample.js";
import { bindDesignGuidance, renderTypographyControl } from "./design-guidance.js";
import { bindIconography } from "./iconography.js";
import { bindThemeShadow } from "./theme-shadow.js";
import { bindLayoutPanel, renderLayoutPanel } from "./layout-panel.js";
import { bindTreeViewSample } from "./tree-view-sample.js";
import { bindMediaPlayerSample } from "./media-player-sample.js";
import { renderInline, renderParagraph } from "./inline-text.js";
import { bindRichTextSample } from "./rich-text-sample.js";
import { bindColorPickerSample } from "./color-picker-sample.js";
import { bindSplitViewSample } from "./split-view-sample.js";
import { bindGridViewSample } from "./grid-view-sample.js";
import { bindPopupSample } from "./popup-sample.js";
import { bindComboBoxSample } from "./combo-box-sample.js";
import { bindBreadcrumbBarSample } from "./breadcrumb-bar-sample.js";
import { bindNotificationSamples } from "./notification-sample.js";
import { bindTableViewSample } from "./table-view-sample.js";
import { bindCalendarViewSample } from "./calendar-view-sample.js";
import { bindAnnotatedScrollBarSample } from "./annotated-scroll-bar-sample.js";
import { bindPipsPagerSample } from "./pips-pager-sample.js";
import { bindBindingSample } from "./binding-sample.js";
import { bindPullToRefreshSample } from "./pull-to-refresh-sample.js";
import { bindSwipeControlSample } from "./swipe-control-sample.js";
import { bindThemeTransitionSample } from "./theme-transition-sample.js";
import { bindStandardUICommandSample } from "./standard-ui-command-sample.js";
import { bindFlipViewSample } from "./flip-view-sample.js";
import { bindEasingFunctionSample } from "./easing-function-sample.js";
import { bindAnimatedIconSample } from "./animated-icon-sample.js";
import { bindInkSample } from "./ink-sample.js";
import { bindItemsViewSample } from "./items-view-sample.js";
import { bindItemsRepeaterSample } from "./items-repeater-sample.js";
import { bindTemplatesSample } from "./templates-sample.js";
import { bindAutoSuggestSample } from "./auto-suggest-sample.js";
import { bindMixedTextSample } from "./mixed-text-sample.js";
import { bindResourceRefsSample } from "./resource-refs-sample.js";
import { bindButtonSample } from "./button-sample.js";
import { typescriptSamples } from "./typescript-samples.generated.js";
import { samplePages } from "./sample-pages.generated.js";
import { bindAnimatedVisualPlayer, renderAnimatedVisualPlayer } from "./animated-visual-player.js";
import {
  bindCustomUserControls,
  renderCounterControl,
  renderTemperatureConverter,
  renderValidatedPasswordBox,
} from "./custom-user-controls.js";
import { bindContentDialogSample } from "./content-dialog-sample.js";
import { bindRepeatButtonSample } from "./repeat-button-sample.js";
import { bindTabViewSample } from "./tab-view-sample.js";
import { bindXamlResourcesSample } from "./xaml-resources-sample.js";
import { renderSvgShape } from "./shapes.js";
import { acceleratorName, bindXamlCommands, collectXamlCommands } from "./xaml-command.js";

const iconNames = new Map(
  Object.entries(iconPaths).map(([name, entry]) => [entry.code.toLowerCase(), name]),
);

function glyphName(value: unknown): string {
  if (!isNode(value)) return "";
  const glyph = str(value, "Glyph");
  const code = glyph.codePointAt(0)?.toString(16).toLowerCase();
  return code ? (iconNames.get(code) ?? "") : "";
}

function enumName(node: XbfNode, property: string, names: string[]): string | undefined {
  const value = node.p[property];
  if (typeof value === "string") return value.toLowerCase();
  const ordinal = enumValue(node, property);
  return ordinal === undefined ? undefined : names[ordinal];
}

function slot(el: HTMLElement, nodes: XbfNode[]) {
  for (const node of nodes) {
    const child = render(node);
    if (child) el.append(child);
  }
  return el;
}

function stack(node: XbfNode): HTMLElement {
  const el = div("x-stack");
  el.style.flexDirection = enumValue(node, "Orientation") === 1 ? "row" : "column";
  const spacing = num(node, "Spacing");
  if (spacing !== undefined) el.style.gap = spacing + "px";
  frame(node, el);
  /* NavigationViewPage.xaml's compiled StackPanel keeps Resources in c and its actual
     ControlExample children in Children; a non-empty c must not hide the latter. */
  const children = nodeList(node.p.Children);
  return slot(el, children.length ? children : childNodes(node));
}

/* GridLength keeps its unit in the dump: 0 Auto, 1 Pixel, 2 Star. A definition with
   no length is a 1* row or column, which is the XAML default. */
function gridSize(definition: XbfNode | undefined, axis: "Height" | "Width"): string {
  const value = definition?.p[axis] as { g?: [number, number] } | number | undefined;
  if (value === undefined) return "minmax(0, 1fr)";
  if (typeof value === "number") return value + "px";
  if (!value.g) return "minmax(0, 1fr)";
  const [unit, length] = value.g;
  if (unit === 0) return "auto";
  if (unit === 2) return "minmax(0, " + length + "fr)";
  return length + "px";
}

function grid(node: XbfNode): HTMLElement {
  const el = div("x-grid");
  const rows = nodeList(node.p.RowDefinitions);
  const columns = nodeList(node.p.ColumnDefinitions);
  /* A Grid with a fixed Height and no RowDefinitions gets one implicit star row in WinUI, so the
     row fills the height instead of sizing to its content. RichTextBlock's overflow model depends
     on that: its containers must keep the row height or the content would drive it. Auto-height
     grids keep the content-sized row. */
  const implicitRow = num(node, "Height") !== undefined ? "minmax(0, 1fr)" : "auto";
  el.style.gridTemplateRows = rows.map((row) => gridSize(row, "Height")).join(" ") || implicitRow;
  el.style.gridTemplateColumns =
    columns.map((column) => gridSize(column, "Width")).join(" ") || "minmax(0, auto)";
  const rowGap = num(node, "RowSpacing");
  const columnGap = num(node, "ColumnSpacing");
  if (rowGap !== undefined) el.style.rowGap = rowGap + "px";
  if (columnGap !== undefined) el.style.columnGap = columnGap + "px";
  frame(node, el);

  for (const child of childNodes(node)) {
    const rendered = render(child);
    if (!rendered) continue;
    const row = num(child, "Row");
    const column = num(child, "Column");
    if (row !== undefined) rendered.style.gridRow = String(row + 1);
    if (column !== undefined) rendered.style.gridColumn = String(column + 1);
    const rowSpan = num(child, "RowSpan");
    const columnSpan = num(child, "ColumnSpan");
    if (rowSpan !== undefined) rendered.style.gridRowEnd = `span ${rowSpan}`;
    if (columnSpan !== undefined) rendered.style.gridColumnEnd = `span ${columnSpan}`;
    el.append(rendered);
  }
  return el;
}

function canvas(node: XbfNode): HTMLElement {
  const el = div("x-canvas");
  frame(node, el);
  for (const child of childNodes(node)) {
    const rendered = render(child);
    if (!rendered) continue;
    const left = num(child, "Left");
    const top = num(child, "Top");
    if (left !== undefined) rendered.style.left = left + "px";
    if (top !== undefined) rendered.style.top = top + "px";
    el.append(rendered);
  }
  return el;
}

/* RelativePanel places children relative to named siblings. Below/Above group them into
   bands that stack; within a band a stable topological order puts RightOf anchors first
   and LeftOf children before their anchors, with document order breaking ties -- which
   is what lines the RichEditBox toolbar's Bold < Italic < FontColor chain up behind the
   open/save pair. Each band is a flex row sizing children to content the way the panel
   does; a grid would couple column widths across bands (the editor's 300px would push
   the toolbar apart), and cross-band AlignLeftWith pins (the AutoSuggestBox subtitle
   under the title) have no column to pin to here -- that subtitle sits at the band's
   edge instead. */
function relativePanel(node: XbfNode): HTMLElement {
  const el = div("x-relative-panel");
  frame(node, el);
  /* The RichEditBox panel's resolved list carries its Resources' ResourceDictionary, not
     the children; the declared Children win here the way stack() lets them win. */
  const declared = nodeList(node.p.Children).filter(isNode);
  const children = (declared.length ? declared : childNodes(node)).filter(isNode);
  const named = new Map<string, XbfNode>();
  for (const child of children) if (child.n) named.set(child.n, child);

  const band = new Map<XbfNode, number>();
  for (const child of children) band.set(child, 0);
  for (let pass = 0; pass < children.length + 1; pass++) {
    let moved = false;
    for (const child of children) {
      const below = str(child, "Below");
      const anchor = named.get(below ?? "") ?? named.get(str(child, "Above") ?? "");
      if (!anchor || anchor === child) continue;
      /* Below pushes the child after the anchor; Above pushes the anchor below the child. */
      const target = below ? child : anchor;
      const other = below ? anchor : child;
      if ((band.get(target) ?? 0) <= (band.get(other) ?? 0)) {
        band.set(target, (band.get(other) ?? 0) + 1);
        moved = true;
      }
    }
    if (!moved) break;
  }

  for (const bandIndex of [...new Set(children.map((child) => band.get(child)))].sort(
    (a, b) => (a ?? 0) - (b ?? 0),
  )) {
    const row = div("x-relative-band");
    const inBand = children.filter((child) => band.get(child) === bandIndex);
    const pos = new Map(inBand.map((child, index) => [child, index]));
    const dependents = new Map<XbfNode, XbfNode[]>();
    const indegree = new Map(inBand.map((child) => [child, 0]));
    const edge = (from: XbfNode, to: XbfNode) => {
      dependents.set(from, [...(dependents.get(from) ?? []), to]);
      indegree.set(to, (indegree.get(to) ?? 0) + 1);
    };
    for (const child of inBand) {
      const right = named.get(str(child, "RightOf") ?? "");
      if (right && pos.has(right)) edge(right, child);
      const left = named.get(str(child, "LeftOf") ?? "");
      if (left && pos.has(left)) edge(child, left);
    }
    const ready = inBand.filter((child) => (indegree.get(child) ?? 0) === 0);
    const ordered: XbfNode[] = [];
    while (ready.length) {
      ready.sort((a, b) => (pos.get(a) ?? 0) - (pos.get(b) ?? 0));
      const next = ready.shift() as XbfNode;
      ordered.push(next);
      for (const dependent of dependents.get(next) ?? []) {
        indegree.set(dependent, (indegree.get(dependent) ?? 1) - 1);
        if ((indegree.get(dependent) ?? 0) === 0) ready.push(dependent);
      }
    }
    /* A cycle's leftovers keep document order at the row's end. */
    for (const child of inBand) if (!ordered.includes(child)) ordered.push(child);
    for (const child of ordered) {
      const rendered = render(child);
      if (!rendered) continue;
      /* frame() defaults every element to align-self:stretch, which in a flex row would
         equalise the children's heights; the panel sizes them to content. */
      if (enumValue(child, "VerticalAlignment") === undefined) rendered.style.alignSelf = "";
      row.append(rendered);
    }
    el.append(row);
  }
  return el;
}

function border(node: XbfNode): HTMLElement {
  const el = div("x-border");
  frame(node, el);
  if (isNode(node.p.Shadow)) el.dataset.themeShadow = "";
  if (!box(node, "CornerRadius")) {
    // GeometryPage.xaml publishes OverlayCornerRadius 8 and ControlCornerRadius 4.
    const key = resourceKey(node, "CornerRadius");
    if (key === "OverlayCornerRadius") el.style.borderRadius = "8px";
    else if (key === "ControlCornerRadius") el.style.borderRadius = "4px";
  }
  return slot(el, childNodes(node));
}

function scrollViewer(node: XbfNode): HTMLElement {
  const el = div("x-scroll");
  frame(node, el);
  return slot(el, childNodes(node));
}

/* VariableSizedWrapGrid uses a fixed occupancy map in the primary orientation. CSS Grid's
   column/row auto-flow performs the same first-fit placement and honours both attached spans. */
function applyVariableGridOrientation(el: HTMLElement, horizontal: boolean) {
  const itemWidth = Number(el.dataset.itemWidth);
  const itemHeight = Number(el.dataset.itemHeight);
  const maximum = Number(el.dataset.maximum);
  const width = itemWidth > 0 ? itemWidth + "px" : "auto";
  const height = itemHeight > 0 ? itemHeight + "px" : "auto";
  el.dataset.orientation = horizontal ? "horizontal" : "vertical";
  el.style.gridAutoFlow = horizontal ? "row" : "column";
  el.style.gridAutoColumns = width;
  el.style.gridAutoRows = height;
  el.style.gridTemplateColumns = horizontal ? `repeat(${maximum}, ${width})` : "";
  el.style.gridTemplateRows = horizontal ? "" : `repeat(${maximum}, ${height})`;
}

function variableSizedWrapGrid(node: XbfNode): HTMLElement {
  const el = div("x-variable-grid");
  el.style.display = "grid";
  el.dataset.itemWidth = String(num(node, "ItemWidth") ?? 0);
  el.dataset.itemHeight = String(num(node, "ItemHeight") ?? 0);
  el.dataset.maximum = String(num(node, "MaximumRowsOrColumns") ?? 1);
  applyVariableGridOrientation(el, enumValue(node, "Orientation") === 1);
  for (const childNode of childNodes(node)) {
    const child = render(childNode);
    if (!child) continue;
    const rows = num(childNode, "RowSpan") ?? 1;
    const columns = num(childNode, "ColumnSpan") ?? 1;
    child.style.gridRow = "span " + rows;
    child.style.gridColumn = "span " + columns;
    el.append(child);
  }
  frame(node, el);
  return el;
}

/* ---- text and media ----------------------------------------------------- */

function textBlock(node: XbfNode): HTMLElement {
  const el = document.createElement("winui-text-block") as HTMLElement;
  const inline = node.p.Inlines;
  const inlineNodes = nodeList(inline);
  if (inlineNodes.length) {
    /* The TextBlock page's inline example carries Run, LineBreak and Span children; the
       component slots light content (its inlines property documents the same), and
       renderInline recurses into the Span. The dump strips the text of everything but
       attributed Runs, so the block is marked for the mixed-text patcher. */
    el.dataset.mixedText = "1";
    for (const child of inlineNodes) el.append(renderInline(child));
  } else {
    el.textContent = str(node, "Text") || (typeof inline === "string" ? inline : "");
    /* A Text the dump keeps only as a reference -- XamlResources' ThemeString -- is tagged
       for the resource-refs binder. */
    const textRef = resourceKey(node, "Text");
    if (textRef) el.dataset.resourceRef = textRef;
  }
  // A plain TextBlock is Body; BaseTextBlockStyle is the SemiBold style samples name.
  el.setAttribute("size", RAMP[resourceKey(node, "Style")] ?? "body");
  /* The component manages its own font styles from its properties -- inline styles set here
     are wiped by its updated() -- so the XAML values go in as the attributes it reads. The
     TextAlignment enum is Center=0, Left/Start=1, Right/End=2, Justify=3
     (coretypes2.idl); the component's map already reads those numbers. */
  const weight = node.p.FontWeight;
  if (typeof weight === "string") el.setAttribute("font-weight", weight);
  const size = num(node, "FontSize");
  if (size !== undefined) el.setAttribute("font-size", String(size));
  const family = str(node, "FontFamily");
  if (family)
    el.setAttribute(
      "font-family",
      family === "Consolas" ? "Consolas, ui-monospace, monospace" : family,
    );
  if (enumValue(node, "TextWrapping") !== undefined) el.setAttribute("wrap", "true");
  const align = enumValue(node, "TextAlignment");
  if (align !== undefined) el.setAttribute("text-alignment", String(align));
  frame(node, el);
  return el;
}

function image(node: XbfNode, property = "Source"): HTMLImageElement {
  const el = document.createElement("img");
  const source = str(node, property);
  if (source) el.src = assetUrl(source.replace(/^ms-appx:\/\/\//, ""));
  /* A reference the dump carries no value for -- the Spacing page's CardsImage/DialogImage,
     XamlResources' ImageSource -- is tagged for the resource-refs binder, which resolves
     it per theme from the gallery's own definitions. */
  else if (resourceKey(node, property)) el.dataset.resourceRef = resourceKey(node, property);
  if (resourceKey(node, property) === "HeaderImage") el.dataset.designHeader = "";
  el.alt = property === "Source" ? str(node, "Name") : "";
  frame(node, el);
  return el;
}

/* CBitmapIcon::CreateWritableBitmapFromSource preserves alpha and replaces RGB with
   Foreground. A masked, currentColor container is the browser equivalent. */
function paintBitmapMonochrome(el: HTMLElement, monochrome: boolean) {
  const source = el.dataset.uri ?? "";
  el.dataset.monochrome = String(monochrome);
  el.style.backgroundColor = monochrome ? "currentColor" : "transparent";
  const mask = monochrome ? 'url("' + source + '")' : "none";
  el.style.maskImage = mask;
  el.style.setProperty("-webkit-mask-image", mask);
  el.style.maskSize = "contain";
  el.style.setProperty("-webkit-mask-size", "contain");
  el.style.maskPosition = "center";
  el.style.setProperty("-webkit-mask-position", "center");
  el.style.maskRepeat = "no-repeat";
  el.style.setProperty("-webkit-mask-repeat", "no-repeat");
  const image = el.querySelector("img");
  if (image) image.style.visibility = monochrome ? "hidden" : "visible";
}

function bitmapIcon(node: XbfNode): HTMLElement {
  const el = div("x-bitmap-icon");
  el.style.display = "inline-block";
  el.style.lineHeight = "0";
  const source = str(node, "UriSource");
  el.dataset.uri = assetUrl(source.replace(/^ms-appx:\/\/\//, ""));
  const child = image(node, "UriSource");
  child.style.display = "block";
  el.append(child);
  frame(node, el);
  paintBitmapMonochrome(el, flag(node, "ShowAsMonochrome") ?? true);
  return el;
}

/* ---- the gallery's own wrapper ------------------------------------------ */

function parseDefinition(source: string): { header: string; xaml: string; sharp: string } {
  const sections: Record<string, string[]> = { header: [], xaml: [], "c#": [] };
  let current = "";
  for (const line of source.split("\n")) {
    if (line.startsWith("--- ")) {
      current = line.slice(4).trim().toLowerCase();
      if (!sections[current]) sections[current] = [];
      continue;
    }
    if (current) sections[current].push(line.replace(/\r$/, ""));
  }
  const join = (lines: string[]) => lines.join("\n").trim();
  return { header: join(sections.header), xaml: join(sections.xaml), sharp: join(sections["c#"]) };
}

function codeBlock(): HTMLElement {
  const el = div("x-code");
  el.hidden = true;
  const tabs = div("x-code-tabs");
  const pre = document.createElement("pre");
  pre.className = "x-code-body";
  const pick = (text: string) => {
    pre.textContent = text;
    el.hidden = !text;
  };
  for (const [label, key] of [["TypeScript", "typescript"]] as const) {
    const tab = document.createElement("button");
    tab.className = "x-code-tab";
    tab.textContent = label;
    tab.dataset.key = key;
    tab.addEventListener("click", () => {
      for (const other of tabs.children) other.removeAttribute("aria-selected");
      tab.setAttribute("aria-selected", "true");
      pick(el.dataset[key] ?? "");
    });
    tabs.append(tab);
  }
  el.append(tabs, pre);
  return el;
}

function controlExample(node: XbfNode): HTMLElement {
  const section = div("x-example");
  frame(node, section);

  // The header comes from the "--- header" section of the .txt, so it is filled in below.
  const header = div("x-example-header");
  header.hidden = !str(node, "HeaderText");
  header.textContent = str(node, "HeaderText");
  section.append(header);

  const display = div("x-example-display");
  const example = div("x-example-card");
  const content = node.p.Example;
  if (isNode(content)) slot(example, [content]);
  display.append(example);

  const output = node.p.Output;
  if (isNode(output)) {
    const panel = div("x-example-output");
    const caption = document.createElement("winui-text-block");
    caption.textContent = "Output:";
    panel.append(caption);
    slot(panel, [output]);
    display.append(panel);
  }
  const options = node.p.Options;
  if (isNode(options)) {
    const panel = div("x-example-options");
    slot(panel, [options]);
    display.append(panel);
  }
  section.append(display);

  // Source code: the header stays with the original .txt; the code shown is the live TS binding.
  const definition = str(node, "SampleDefinition");
  const expander = document.createElement("winui-expander");
  expander.setAttribute("heading", "Source code");
  if (definition) {
    const body = codeBlock();
    expander.append(body);
    fetch(assetUrl("Samples/" + definition.replace(/\\/g, "/")))
      .then((response) => (response.ok ? response.text() : ""))
      .then(async (text) => {
        if (!text) return;
        const parts = parseDefinition(text);
        if (parts.header) {
          header.textContent = parts.header;
          header.hidden = false;
        }
        const page = definition.split("\\")[0];
        const source = typescriptSamples[page];
        body.dataset.typescript = source
          ? await fetch(assetUrl("Samples/TypeScript/" + source)).then((response) =>
              response.ok ? response.text() : "// The TypeScript source could not be loaded.",
            )
          : "// This sample is declarative XAML; no TypeScript code-behind is required.";
        const first = body.querySelector(".x-code-tab") as HTMLElement | null;
        first?.click();
      })
      .catch(() => {});
    section.append(expander);
  }
  return section;
}

/* ---- icons and shapes --------------------------------------------------- */

/* SymbolIcon resolves its enum through the framework's table; FontIcon names a glyph
   directly. The Segoe Fluent Icons font the gallery paints these with exists only on
   Windows, so a private-use codepoint draws from the committed icon set's outlines
   instead -- the same source the Iconography page's tiles use. A codepoint outside the
   private use area (the Typography page's math Σ) is a real character the fallback font
   renders, and stays text; the two PUA codepoints the generated set does not carry
   (E725, F89A) are filled from the icon set after the render. */
const GLYPH_BY_CODE = new Map<string, string>(
  Object.entries(iconPaths).map(([name, icon]) => [icon.code, name] as [string, string]),
);

function glyphIcon(glyph: string, node: XbfNode): HTMLElement {
  const el = document.createElement("span");
  el.className = "x-glyph";
  el.setAttribute("aria-hidden", "true");
  const code = glyph.codePointAt(0);
  const name =
    code === undefined
      ? undefined
      : GLYPH_BY_CODE.get(code.toString(16).toUpperCase().padStart(4, "0"));
  if (name) {
    el.innerHTML = iconMarkup(name);
  } else if (code !== undefined && code >= 0xe000 && code <= 0xf8ff) {
    /* A dedicated attribute: the Iconography page's tiles carry data-glyph for their own
       lazy loader, and this fill must not eagerly fetch all 1574 of them. */
    el.dataset.pendingGlyph = glyph;
  } else {
    el.textContent = glyph;
  }
  const size = num(node, "FontSize");
  if (size !== undefined) el.style.fontSize = size + "px";
  const foreground = node.p.Foreground;
  if (typeof foreground === "string") el.style.color = color(foreground);
  frame(node, el);
  return el;
}

const iconsetSvgs = new Map<string, string>();

function fillPendingGlyphs(root: HTMLElement) {
  for (const el of root.querySelectorAll<HTMLElement>("[data-pending-glyph]")) {
    const code =
      (el.dataset.pendingGlyph ?? "").codePointAt(0)?.toString(16).toUpperCase().padStart(4, "0") ??
      "";
    if (!code) continue;
    const cached = iconsetSvgs.get(code);
    const pending: Promise<string> =
      cached !== undefined
        ? Promise.resolve(cached)
        : fetch(assetUrl(`iconset/svg/u${code}.svg`))
            .then((response) => (response.ok ? response.text() : ""))
            .then((svg) => {
              const sized = svg.replace("<svg ", '<svg width="1em" height="1em" ');
              iconsetSvgs.set(code, sized);
              return sized;
            })
            .catch(() => "");
    void pending.then((svg: string) => {
      if (svg && el.isConnected && !el.textContent && !el.querySelector("svg")) {
        el.innerHTML = svg;
      }
    });
  }
}

function icon(node: XbfNode, name: "FontIcon" | "SymbolIcon"): HTMLElement {
  if (name === "FontIcon") return glyphIcon(str(node, "Glyph"), node);
  const value = enumValue(node, "Symbol");
  return glyphIcon(value === undefined ? "" : (symbols[value] ?? ""), node);
}

/* Rectangle and Ellipse only carry a brush and a corner radius in the samples. */
function shape(node: XbfNode, name: "Rectangle" | "Ellipse"): HTMLElement {
  const el = div("x-shape");
  el.dataset.shape = name.toLowerCase();
  frame(node, el);
  paint(node, el, "Fill", "background");
  paint(node, el, "Stroke", "borderColor");
  const strokeThickness = num(node, "StrokeThickness");
  /* The dump omits StrokeThickness when a shape leaves it at the framework default of
     1 (Shape.StrokeThickness, per the WinUI docs; CShape::GetStrokeThickness,
     shape.cpp:116-129, zeroes it only when no Stroke brush is set). A shape with a
     Stroke and no thickness still draws that 1px edge -- the ItemsRepeater page's
     ColorRectangle (ItemsRepeaterPage.xaml:461-465) is one. */
  const hasStroke = typeof node.p.Stroke === "string" || resourceKey(node, "Stroke") !== "";
  if (strokeThickness !== undefined || hasStroke) {
    el.style.borderStyle = "solid";
    el.style.borderWidth = (strokeThickness ?? 1) + "px";
  }
  if (name === "Ellipse") el.style.borderRadius = "50%";
  else {
    const radiusX = num(node, "RadiusX");
    const radiusY = num(node, "RadiusY");
    if (radiusX !== undefined) el.style.borderRadius = `${radiusX}px ${radiusY ?? radiusX}px`;
  }
  return el;
}

/* ---- controls ----------------------------------------------------------- */

/* The component names do not all follow WinUI's spacing: CheckBox is winui-checkbox. */
const TAG: Record<string, string> = {
  CheckBox: "winui-checkbox",
  ComboBoxItem: "winui-combo-box-item",
  NavigationViewItem: "winui-navigation-item",
  NavigationViewItemHeader: "winui-navigation-header",
  NavigationViewItemSeparator: "winui-navigation-item-separator",
  RefreshContainer: "winui-pull-to-refresh",
  RadioMenuFlyoutItem: "winui-radio-menu-flyout-item",
  ToggleMenuFlyoutItem: "winui-toggle-menu-flyout-item",
  SplitMenuFlyoutItem: "winui-split-menu-flyout-item",
};

const TEXT_CONTROLS = new Set([
  "CheckBox",
  "RadioButton",
  "ToggleButton",
  "ToggleSwitch",
  "HyperlinkButton",
  "Button",
]);

function control(node: XbfNode, name: string): HTMLElement | null {
  const tag = TAG[name] ?? "winui-" + kebab(name);
  if (!customElements.get(tag)) return null;
  const el = document.createElement(tag) as HTMLElement;

  for (const [prop, attr] of [
    ["Title", "title"],
    ["Header", "header"],
    ["PlaceholderText", "placeholder"],
    ["Text", "value"],
  ] as const) {
    const value = node.p[prop];
    if (typeof value === "string" && value) el.setAttribute(attr, value);
  }
  const automationName = str(node, "Name");
  if (automationName) el.setAttribute("aria-label", automationName);
  if (name === "HyperlinkButton" && typeof node.p.NavigateUri === "string") {
    el.setAttribute("href", node.p.NavigateUri);
  }
  if (name === "MediaPlayerElement") {
    const source = str(node, "Source");
    if (source) {
      /* tools/media.py preserves the Gallery streams in browser-decodable WebM. */
      const local = source.replace(/^ms-appx:\/\/\//, "").replace(/\.wmv$/i, ".webm");
      el.setAttribute("src", assetUrl(local));
    }
    if (flag(node, "AreTransportControlsEnabled")) {
      el.setAttribute("are-transport-controls-enabled", "");
    }
    if (flag(node, "AutoPlay")) el.setAttribute("auto-play", "");
    const stretch = str(node, "Stretch");
    if (stretch) el.setAttribute("stretch", stretch);
  }
  if (name === "PersonPicture") {
    const initials = str(node, "Initials");
    if (initials) el.setAttribute("initials", initials);
  }
  const value = num(node, "Value");
  if (value !== undefined) el.setAttribute("value", String(value));
  const onChange = node.p.IsOn ?? node.p.IsChecked;
  if (onChange === true) el.setAttribute("checked", "");
  /* CheckBoxPage.xaml: the three-state and select-all boxes carry IsThreeState. */
  if (name === "CheckBox" && flag(node, "IsThreeState")) el.setAttribute("three-state", "");
  if (name === "ComboBoxItem") {
    const content = str(node, "Content");
    el.setAttribute("value", str(node, "Tag") || content);
    el.textContent = content;
  }
  const frameworkTag = str(node, "Tag");
  if (frameworkTag) el.dataset.tag = frameworkTag;
  if (name === "PagerControl") {
    const display = enumValue(node, "DisplayMode");
    const displayName =
      typeof node.p.DisplayMode === "string"
        ? node.p.DisplayMode.toLowerCase()
        : display !== undefined
          ? ["auto", "combobox", "numberbox", "buttonpanel"][display]
          : undefined;
    if (displayName) el.setAttribute("display-mode", displayName);
    const count = num(node, "NumberOfPages");
    if (count !== undefined) el.setAttribute("number-of-pages", String(count));
    const selected = num(node, "SelectedPageIndex");
    if (selected !== undefined) el.setAttribute("selected-page-index", String(selected));
    for (const [property, attribute] of [
      ["PrefixText", "prefix-text"],
      ["SuffixText", "suffix-text"],
      ["FirstButtonVisibility", "first-button-visibility"],
      ["PreviousButtonVisibility", "previous-button-visibility"],
      ["NextButtonVisibility", "next-button-visibility"],
      ["LastButtonVisibility", "last-button-visibility"],
    ] as const) {
      const value = node.p[property];
      if (typeof value === "string") el.setAttribute(attribute, value);
      else if (isNode(value))
        el.setAttribute(
          attribute,
          ["visible", "hiddenonedge", "hidden"][enumValue(node, property) ?? 0],
        );
    }
  }
  if (name === "DatePicker") {
    el.setAttribute("day-format", str(node, "DayFormat") || "{day.integer}");
    const yearVisible = flag(node, "YearVisible");
    if (yearVisible !== undefined) el.setAttribute("year-visible", String(yearVisible));
  }
  if (name === "TimePicker") {
    const clock = str(node, "ClockIdentifier");
    if (clock) el.setAttribute("clock-identifier", clock);
    const increment = num(node, "MinuteIncrement");
    if (increment !== undefined) el.setAttribute("minute-increment", String(increment));
  }
  if (["DropDownButton", "SplitButton", "ToggleSplitButton", "AppBarButton"].includes(name)) {
    const flyout = node.p.Flyout;
    if (isNode(flyout)) {
      const popup = render(flyout);
      if (popup) {
        popup.hidden = true;
        for (const child of [...el.children]) {
          if (child !== popup && ["WINUI-FLYOUT", "WINUI-MENU-FLYOUT"].includes(child.tagName)) {
            child.remove();
          }
        }
        (el as HTMLElement & { flyout: HTMLElement | null }).flyout = popup;
      }
    }
  }
  if (name === "Button") {
    const tag = str(node, "Tag");
    if (tag) el.setAttribute("tag", tag);
    const flyout = node.p.Flyout;
    if (isNode(flyout)) {
      const popup = render(flyout);
      if (popup) {
        popup.hidden = true;
        (el as HTMLElement & { flyout: HTMLElement | null }).flyout = popup;
      }
    }
    for (const [property, attribute] of [
      ["HorizontalContentAlignment", "horizontal-content-alignment"],
      ["VerticalContentAlignment", "vertical-content-alignment"],
    ] as const) {
      const value = enumValue(node, property);
      if (value !== undefined)
        el.setAttribute(attribute, ["left", "center", "right", "stretch"][value]);
    }
    const position = num(node, "PositionInSet");
    const size = num(node, "SizeOfSet");
    if (position !== undefined) el.setAttribute("position-in-set", String(position));
    if (size !== undefined) el.setAttribute("size-of-set", String(size));
  }
  if (name === "RichEditBox") {
    if (flag(node, "AcceptsReturn")) el.setAttribute("accepts-return", "");
    const spellcheck = flag(node, "IsSpellCheckEnabled");
    if (spellcheck !== undefined) el.setAttribute("is-spell-check-enabled", String(spellcheck));
    const family = str(node, "FontFamily");
    const size = num(node, "FontSize");
    if (family) el.setAttribute("font-family", family);
    if (size !== undefined) el.setAttribute("font-size", String(size));
    for (const [property, attribute] of [
      ["HorizontalScrollBarVisibility", "horizontal-scroll-bar-visibility"],
      ["VerticalScrollBarVisibility", "vertical-scroll-bar-visibility"],
    ] as const) {
      const value = enumValue(node, property);
      if (value !== undefined)
        el.setAttribute(attribute, ["disabled", "auto", "hidden", "visible"][value]);
    }
  }
  if (name === "TextBox") {
    if (flag(node, "AcceptsReturn")) el.setAttribute("accepts-return", "");
    if (flag(node, "IsReadOnly")) el.setAttribute("is-read-only", "");
    if (flag(node, "IsSpellCheckEnabled")) el.setAttribute("is-spell-check-enabled", "");
    for (const [property, attribute] of [
      ["CharacterSpacing", "character-spacing"],
      ["FontFamily", "font-family"],
      ["FontSize", "font-size"],
      ["SelectionHighlightColor", "selection-highlight-color"],
    ] as const) {
      const value = node.p[property];
      if (typeof value === "string" || typeof value === "number")
        el.setAttribute(attribute, String(value));
    }
    const style = enumValue(node, "FontStyle");
    if (style !== undefined) el.setAttribute("font-style", ["normal", "oblique", "italic"][style]);
    const wrapping = enumValue(node, "TextWrapping");
    if (wrapping !== undefined)
      el.setAttribute("text-wrapping", ["nowrap", "nowrap", "wrap", "wrapwholewords"][wrapping]);
    const template = resourceKey(node, "Template");
    if (template) el.setAttribute("template", template);
  }
  if (name === "AnimatedIcon") {
    const fallback = node.p.FallbackIconSource;
    const symbol = isNode(fallback) ? enumValue(fallback, "Symbol") : undefined;
    const glyph = isNode(fallback) ? glyphName(fallback) : "";
    if (symbol !== undefined) el.setAttribute("fallback-icon", symbols[symbol] ?? "");
    else if (glyph) el.setAttribute("fallback-icon", glyph);
  }
  if (name === "RichTextBlock") {
    const selection = str(node, "SelectionHighlightColor");
    if (selection) el.setAttribute("selection-highlight-color", selection);
    const alignment = enumValue(node, "TextAlignment");
    if (alignment !== undefined) el.setAttribute("text-alignment", String(alignment));
    const wrapping = enumValue(node, "TextWrapping");
    if (wrapping !== undefined) el.setAttribute("text-wrapping", String(wrapping));
  }
  if (name === "NumberBox") {
    if (flag(node, "AcceptsExpression")) el.setAttribute("accepts-expression", "");
    const small = num(node, "SmallChange");
    const large = num(node, "LargeChange");
    if (small !== undefined) el.setAttribute("small-change", String(small));
    if (large !== undefined) el.setAttribute("large-change", String(large));
    const placement = str(node, "SpinButtonPlacementMode");
    if (placement) el.setAttribute("spin-button-placement-mode", placement);
    const validation = str(node, "ValidationMode");
    if (validation) el.setAttribute("validation-mode", validation);
  }
  if (name === "NavigationView") {
    const paneTitle = str(node, "PaneTitle");
    if (paneTitle) el.setAttribute("pane-title", paneTitle);
    for (const [property, attribute] of [
      ["ExpandedModeThresholdWidth", "expanded-mode-threshold-width"],
      ["CompactModeThresholdWidth", "compact-mode-threshold-width"],
    ] as const) {
      const threshold = num(node, property);
      if (threshold !== undefined) el.setAttribute(attribute, String(threshold));
    }
    const mode = enumName(node, "PaneDisplayMode", [
      "auto",
      "left",
      "top",
      "leftcompact",
      "leftminimal",
    ]);
    if (mode !== undefined) el.setAttribute("pane-display-mode", mode);
    const settings = flag(node, "IsSettingsVisible");
    if (settings !== undefined) el.setAttribute("is-settings-visible", String(settings));
    const back = enumName(node, "IsBackButtonVisible", ["collapsed", "visible", "auto"]);
    if (back !== undefined) el.setAttribute("is-back-button-visible", back);
    const follows = enumName(node, "SelectionFollowsFocus", ["disabled", "enabled"]);
    if (follows !== undefined) el.setAttribute("selection-follows-focus", follows);
    for (const item of nodeList(node.p.MenuItems)) {
      const child = render(item);
      if (child) el.append(child);
    }
    for (const item of nodeList(node.p.FooterMenuItems)) {
      const child = render(item);
      if (child) {
        child.setAttribute("slot", "footer");
        el.append(child);
      }
    }
    for (const [property, target] of [
      ["AutoSuggestBox", "autoSuggestBox"],
      ["PaneCustomContent", "paneCustomContent"],
      ["PaneFooter", "paneFooter"],
    ] as const) {
      const value = node.p[property];
      if (isNode(value)) {
        const content = render(value);
        if (content) (el as any)[target] = content;
      }
    }
  }
  if (name === "NavigationViewItemHeader") {
    el.textContent = str(node, "Content");
  }
  if (name === "NavigationViewItem") {
    const content = str(node, "Content");
    if (content) {
      el.setAttribute("value", content);
      const label = document.createElement("span");
      label.className = "x-navigation-label";
      label.textContent = content;
      el.append(label);
    }
    const icon = str(node, "Icon");
    if (icon) el.setAttribute("icon", icon);
    if (nodeList(node.p.MenuItems).length) el.setAttribute("expandable", "");
    for (const child of nodeList(node.p.MenuItems)) {
      const nested = render(child);
      if (nested) {
        nested.setAttribute("slot", "children");
        el.append(nested);
      }
    }
  }
  if (name === "ListView") {
    for (const [property, attribute] of [
      ["AllowDrop", "allow-drop"],
      ["CanDrag", "can-drag"],
      ["CanDragItems", "can-drag-items"],
      ["CanReorderItems", "can-reorder-items"],
      ["IsItemClickEnabled", "is-item-click-enabled"],
      ["ShowsScrollingPlaceholders", "shows-scrolling-placeholders"],
    ] as const) {
      if (flag(node, property)) el.setAttribute(attribute, "");
    }
    const template = resourceKey(node, "ItemTemplate");
    if (template) el.setAttribute("item-template", template);
    const transitions = node.p.ItemContainerTransitions;
    if (isNode(transitions)) {
      el.setAttribute(
        "item-container-transitions",
        transitions.c
          .filter(isNode)
          .map((child) => child.t)
          .join(" "),
      );
    }
    for (const item of nodeList(node.p.Items)) {
      if (item.t === "String") {
        const child = document.createElement("winui-list-view-item");
        child.setAttribute("value", str(item, "Value"));
        child.textContent = str(item, "Value");
        el.append(child);
      } else {
        const child = render(item);
        if (child) el.append(child);
      }
    }
  }
  if (name === "ItemsRepeater") {
    const horizontal = num(node, "HorizontalCacheLength");
    const vertical = num(node, "VerticalCacheLength");
    if (horizontal !== undefined) el.setAttribute("horizontal-cache-length", String(horizontal));
    if (vertical !== undefined) el.setAttribute("vertical-cache-length", String(vertical));
    const template = resourceKey(node, "ItemTemplate");
    if (template) el.setAttribute("item-template", template);
  }
  if (name === "TreeView") {
    if (flag(node, "AllowDrop")) el.setAttribute("allow-drop", "");
    if (flag(node, "CanDragItems")) el.setAttribute("can-drag-items", "");
    const selection = str(node, "SelectionMode");
    if (selection) el.setAttribute("selection-mode", selection);
    const template = resourceKey(node, "ItemTemplate");
    if (template) el.setAttribute("item-template", template);
  }
  if (name === "GridView") {
    for (const [property, attribute] of [
      ["AllowDrop", "allow-drop"],
      ["CanDragItems", "can-drag-items"],
      ["CanReorderItems", "can-reorder-items"],
      ["IsItemClickEnabled", "is-item-click-enabled"],
    ] as const) {
      if (flag(node, property)) el.setAttribute(attribute, "");
    }
    const selection = enumValue(node, "SelectionMode");
    if (selection !== undefined) {
      el.setAttribute(
        "selection-mode",
        ["none", "single", "multiple", "extended"][selection] ?? "single",
      );
    }
  }
  if (name === "FlipView") {
    el.setAttribute(
      "automation-control-type",
      enumValue(node, "AutomationControlType") === 8 ? "list" : "group",
    );
    el.setAttribute("localized-control-type", str(node, "LocalizedControlType"));
    const template = resourceKey(node, "ItemTemplate");
    if (template) el.setAttribute("item-template", template);
    const panel = resourceKey(node, "ItemsPanel");
    if (panel) el.setAttribute("items-panel", panel);
    for (const item of nodeList(node.p.Items)) {
      const content = render(item);
      if (content) {
        const page = document.createElement("winui-flip-view-item");
        page.append(content);
        el.append(page);
      }
    }
  }
  if (name === "BreadcrumbBar") {
    const template = resourceKey(node, "ItemTemplate");
    if (template) el.setAttribute("item-template", template);
  }
  if (name === "TabView") {
    const selected = num(node, "SelectedIndex");
    if (selected !== undefined) el.setAttribute("selected", String(selected));
    const width = str(node, "TabWidthMode");
    if (width) el.setAttribute("tab-width-mode", width);
    const add = flag(node, "IsAddTabButtonVisible");
    if (add !== undefined) el.setAttribute("is-add-tab-button-visible", String(add));
    const template = resourceKey(node, "TabItemTemplate");
    if (template) el.setAttribute("tab-item-template", template);
    for (const item of nodeList(node.p.TabItems)) {
      const child = render(item);
      if (child) el.append(child);
    }
    for (const [property, target] of [
      ["TabStripHeader", "tabStripHeader"],
      ["TabStripFooter", "tabStripFooter"],
    ] as const) {
      const value = node.p[property];
      if (isNode(value)) {
        const content = render(value);
        if (content) (el as any)[target] = content;
      }
    }
  }
  if (name === "TabViewItem") {
    el.setAttribute("heading", str(node, "Header"));
    const closable = flag(node, "IsClosable");
    if (closable !== undefined) el.setAttribute("is-closable", String(closable));
    const source = node.p.IconSource;
    if (isNode(source)) {
      if (source.t === "SymbolIconSource") {
        const symbol = enumValue(source, "Symbol");
        if (symbol !== undefined) el.setAttribute("icon", symbols[symbol] ?? "");
      } else if (source.t === "BitmapIconSource") {
        const uri = str(source, "UriSource");
        if (uri) el.setAttribute("icon-src", assetUrl(uri.replace(/^ms-appx:\/\/\//, "")));
      } else if (source.t === "FontIconSource") {
        el.setAttribute("icon", str(source, "Glyph"));
      }
    }
  }
  if (name === "ItemsView") {
    if (flag(node, "IsItemInvokedEnabled")) el.setAttribute("is-item-invoked-enabled", "");
    const template = resourceKey(node, "ItemTemplate");
    if (template) el.setAttribute("item-template", template);
    const selection = str(node, "SelectionMode");
    if (selection) el.setAttribute("selection-mode", selection);
    const navigation = enumValue(node, "TabFocusNavigation");
    if (navigation !== undefined)
      el.setAttribute("tab-focus-navigation", ["local", "cycle", "once"][navigation]);
  }
  if (name === "ComboBox") {
    const initial = nodeList(node.p.Items).find((item) => flag(item, "IsSelected") === true);
    if (initial) el.setAttribute("selected", str(initial, "Content"));
    const selectedIndex = num(node, "SelectedIndex");
    if (selectedIndex !== undefined) el.setAttribute("selected-index", String(selectedIndex));
    const selectedValue = str(node, "SelectedValue");
    if (selectedValue) el.setAttribute("selected", selectedValue);
    const path = str(node, "DisplayMemberPath");
    if (path) el.setAttribute("display-member-path", path);
    if (flag(node, "IsEditable")) el.setAttribute("is-editable", "");
    const template = resourceKey(node, "ItemTemplate");
    if (template) el.setAttribute("item-template", template);
    for (const item of nodeList(node.p.Items)) {
      if (item.t === "String") {
        const option = document.createElement("winui-combo-box-item");
        option.setAttribute("value", str(item, "Value"));
        option.textContent = str(item, "Value");
        el.append(option);
      } else if (item.t === "SolidColorBrush") {
        const option = document.createElement("winui-combo-box-item");
        const brush = color(str(item, "Color"));
        option.setAttribute("value", brush);
        option.textContent = brush;
        el.append(option);
      } else {
        const child = render(item);
        if (child) el.append(child);
      }
    }
  }
  if (name === "TableView") {
    const columns = node.p.Columns;
    if (Array.isArray(columns)) {
      el.setAttribute(
        "columns",
        columns
          .map((column) => str(column, "Header"))
          .filter(Boolean)
          .join(","),
      );
      /* Each column's Binding names the item field its cells carry; template columns mark
         themselves with a DataTemplate and sort by SortMemberPath. The page's rows are
         filled from these descriptors once the items exist (demo/table-view-sample.ts). */
      const descriptors = columns.map((column: XbfNode) => {
        const binding = (column.c || []).find((child) => child.t === "Binding");
        return {
          path: binding ? str(binding, "Path") : "",
          template: column.c.some((child) => child.t === "DataTemplate"),
          sortMember: str(column, "SortMemberPath") ?? "",
        };
      });
      if (descriptors.length) el.dataset.columnJson = JSON.stringify(descriptors);
    }
    for (const [property, attribute] of [
      ["CanUserSortColumns", "can-user-sort-columns"],
      ["CanUserResizeColumns", "can-user-resize-columns"],
      ["IsReadOnly", "is-read-only"],
    ] as const) {
      const value = flag(node, property);
      if (value !== undefined) el.setAttribute(attribute, String(value));
    }
    for (const [property, attribute] of [
      ["SelectionMode", "selection-mode"],
      ["GridLinesVisibility", "grid-lines-visibility"],
      ["Density", "density"],
      ["RowBackground", "row-background"],
      ["AlternatingRowBackground", "alternating-row-background"],
    ] as const) {
      const value = str(node, property);
      if (value)
        el.setAttribute(attribute, attribute.endsWith("background") ? color(value) : value);
    }
    const context = node.p.ContextFlyout;
    if (isNode(context)) {
      const popup = render(context);
      if (popup) {
        popup.hidden = true;
        (el as HTMLElement & { contextFlyout: HTMLElement | null }).contextFlyout = popup;
      }
    }
  }
  if (name === "Expander") {
    const header = node.p.Header;
    if (typeof header === "string") el.setAttribute("heading", header);
    else if (isNode(header)) {
      const child = render(header);
      if (child) {
        child.setAttribute("slot", "header");
        el.append(child);
      }
    }
    const direction = str(node, "ExpandDirection");
    if (direction) el.setAttribute("expand-direction", direction);
    const expanded = flag(node, "IsExpanded");
    if (expanded !== undefined) el.setAttribute("is-expanded", String(expanded));
    const alignment = enumValue(node, "HorizontalContentAlignment");
    if (alignment !== undefined) {
      el.setAttribute(
        "horizontal-content-alignment",
        ["left", "center", "right", "stretch"][alignment],
      );
    }
    if (typeof node.p.Content === "string") {
      const content = document.createElement("span");
      content.textContent = node.p.Content;
      el.append(content);
    }
  }
  if (name === "InfoBar") {
    el.setAttribute("heading", str(node, "Title"));
    el.setAttribute("message", str(node, "Message"));
    el.setAttribute("severity", str(node, "Severity").toLowerCase() || "informational");
    const open = flag(node, "IsOpen");
    if (open) el.setAttribute("is-open", "");
    const iconVisible = flag(node, "IsIconVisible");
    if (iconVisible !== undefined) el.setAttribute("is-icon-visible", String(iconVisible));
    const closable = flag(node, "IsClosable");
    if (closable !== undefined) el.setAttribute("is-closable", String(closable));
    const iconSource = str(node, "IconSource");
    if (iconSource) el.setAttribute("icon-source", iconSource);
    const action = node.p.ActionButton;
    if (isNode(action))
      (el as HTMLElement & { actionButton: HTMLElement | null }).actionButton = render(action);
  }
  if (name === "RadioButton") {
    const tag = str(node, "Tag");
    if (tag) el.setAttribute("tag", tag);
    const group = str(node, "GroupName");
    const weight = str(node, "FontWeight");
    if (group) el.setAttribute("group-name", group);
    if (weight) el.setAttribute("font-weight", weight);
  }
  if (name === "ParallaxView") {
    for (const [property, attribute] of [
      ["HorizontalShift", "horizontal-shift"],
      ["VerticalShift", "vertical-shift"],
      ["MaxHorizontalShiftRatio", "max-horizontal-shift-ratio"],
      ["MaxVerticalShiftRatio", "max-vertical-shift-ratio"],
    ] as const) {
      const value = num(node, property);
      if (value !== undefined) el.setAttribute(attribute, String(value));
    }
    for (const [property, attribute] of [
      ["IsHorizontalShiftClamped", "is-horizontal-shift-clamped"],
      ["IsVerticalShiftClamped", "is-vertical-shift-clamped"],
    ] as const) {
      const value = flag(node, property);
      if (value !== undefined) el.setAttribute(attribute, String(value));
    }
  }
  if (name === "CalendarView") {
    const selection = enumValue(node, "SelectionMode");
    if (selection !== undefined) {
      el.setAttribute("selection-mode", ["none", "single", "multiple"][selection] ?? "single");
    }
  }
  if (name === "ProgressRing") {
    const active = flag(node, "IsActive");
    if (active !== undefined) el.setAttribute("is-active", String(active));
    const indeterminate = flag(node, "IsIndeterminate");
    if (indeterminate !== undefined) el.setAttribute("indeterminate", String(indeterminate));
  }
  if (name === "ToggleSwitch") {
    const onContent = str(node, "OnContent");
    const offContent = str(node, "OffContent");
    if (onContent) el.setAttribute("on-content", onContent);
    if (offContent) el.setAttribute("off-content", offContent);
  }
  if (name === "PasswordBox") {
    const passwordChar = str(node, "PasswordChar");
    if (passwordChar) el.setAttribute("password-char", passwordChar);
    const reveal = enumValue(node, "PasswordRevealMode");
    if (reveal !== undefined) {
      el.setAttribute("password-reveal-mode", ["peek", "hidden", "visible"][reveal] ?? "peek");
    }
  }
  if (name === "CalendarDatePicker") {
    if (typeof node.p.PlaceholderText === "string")
      el.setAttribute("placeholder-text", node.p.PlaceholderText);
  }
  if (name === "RatingControl") {
    if (typeof node.p.Caption === "string") el.setAttribute("caption", node.p.Caption);
  }
  if (name === "PipsPager") {
    const count = num(node, "NumberOfPages");
    if (count !== undefined) el.setAttribute("number-of-pages", String(count));
  }
  if (name === "InfoBadge") {
    const source = node.p.IconSource;
    if (isNode(source)) {
      if (source.t === "FontIconSource") el.setAttribute("icon-source", str(source, "Glyph"));
      if (source.t === "SymbolIconSource") {
        const symbol = enumValue(source, "Symbol");
        if (symbol !== undefined) el.setAttribute("icon-source", symbols[symbol] ?? "");
      }
    }
  }
  if (name === "AppBarButton" || name === "AppBarToggleButton") {
    const command = context?.commands.get(resourceKey(node, "Command"));
    if (command) {
      if (!str(node, "Label")) el.setAttribute("label", command.label);
      if (!node.p.Icon && command.iconGlyph) el.setAttribute("icon-glyph", command.iconGlyph);
      if (command.description && !el.hasAttribute("title")) {
        // CommandingHelpers maps Description to AutomationProperties.HelpText and ToolTip.
        el.setAttribute("title", command.description);
        el.setAttribute("aria-description", command.description);
      }
      if (command.accelerator) {
        el.setAttribute("aria-keyshortcuts", command.accelerator.replace("Ctrl", "Control"));
      }
      (el as HTMLElement & { command: unknown }).command = command;
    }
    if (flag(node, "IsCompact")) el.setAttribute("is-compact", "");
    if (name === "AppBarToggleButton" && flag(node, "IsThreeState"))
      el.setAttribute("is-three-state", "");
    if (typeof node.p.Label === "string") el.setAttribute("label", node.p.Label);
    const iconNode = node.p.Icon;
    if (typeof iconNode === "string" && iconNode) {
      el.setAttribute("icon", iconNode);
    } else if (isNode(iconNode)) {
      const type = iconNode.t;
      if (type === "FontIcon") {
        el.setAttribute("icon-glyph", str(iconNode, "Glyph"));
      } else if (type === "SymbolIcon") {
        const value = enumValue(iconNode, "Symbol");
        el.setAttribute("icon-glyph", value === undefined ? "" : (symbols[value] ?? ""));
      } else if (type === "BitmapIcon") {
        const source = str(iconNode, "UriSource");
        if (source) el.setAttribute("icon-src", assetUrl(source.replace(/^ms-appx:\/\/\//, "")));
      }
    }
  }
  if (name === "Slider") {
    const orientation = enumValue(node, "Orientation");
    if (orientation !== undefined)
      el.setAttribute("orientation", ["vertical", "horizontal"][orientation]);
    if (flag(node, "IsDirectionReversed")) el.setAttribute("is-direction-reversed", "");
    const small = num(node, "SmallChange");
    const large = num(node, "LargeChange");
    const step = num(node, "StepFrequency");
    if (small !== undefined) el.setAttribute("small-change", String(small));
    if (large !== undefined) el.setAttribute("large-change", String(large));
    if (step !== undefined) el.setAttribute("step-frequency", String(step));
    const snaps = enumValue(node, "SnapsTo");
    if (snaps !== undefined) el.setAttribute("snaps-to", ["stepvalues", "ticks"][snaps]);
    const frequency = num(node, "TickFrequency");
    if (frequency !== undefined) el.setAttribute("tick-frequency", String(frequency));
    const placement = enumValue(node, "TickPlacement");
    if (placement !== undefined) el.setAttribute("tick-placement", String(placement));
  }
  const minimum = num(node, "Minimum");
  const maximum = num(node, "Maximum");
  if (minimum !== undefined) el.setAttribute("min", String(minimum));
  if (maximum !== undefined) el.setAttribute("max", String(maximum));
  if (flag(node, "IsEnabled") === false) el.setAttribute("disabled", "");

  const content = node.p.Content;
  if (isNode(content)) {
    const rendered = render(content);
    if (rendered) {
      if (name === "NavigationView") rendered.setAttribute("slot", "content");
      el.append(rendered);
    }
  } else if (typeof content === "string" && TEXT_CONTROLS.has(name)) {
    const label = document.createElement("span");
    label.textContent = content;
    el.append(label);
  } else if (typeof content === "string" && name === "ListViewItem") {
    /* A ListViewItem's Content is the row's text -- the Templates page's ItemsPanel example
       carries twenty of them as plain strings, and the row renders its own text. */
    el.textContent = content;
  }
  const flyoutType = isNode(node.p.Flyout) ? node.p.Flyout.t : "";
  if (!TEXT_CONTROLS.has(name)) {
    /* The dump carries a content control's Content subtree in both the resolved list and the
       Content property, and the Content branch above already rendered it; drop the matching
       child here so no control shows its content twice. NavigationView needs the same rule --
       its Content goes to the "content" slot -- so it is not special any more. */
    slot(
      el,
      childNodes(node).filter(
        (child) =>
          child.t !== flyoutType &&
          !(isNode(content) && child.t === content.t && child.n === content.n),
      ),
    );
  }
  if (name === "RichTextBlock") {
    /* A RichTextBlock's content lives in Blocks, which childNodes() does not know; the
       ItemsView example's paragraphs reach the dump (minus their stripped text) and the
       mixed-text patcher restores it. */
    for (const block of nodeList(node.p.Blocks)) {
      const rendered = render(block);
      if (rendered) el.append(rendered);
    }
  }
  /* SelectorBar keeps its items in the Items collection, not as children; each item is a
     SelectorBarItem with Text, Icon and IsSelected. */
  if (name === "TeachingTip") {
    el.setAttribute("heading", str(node, "Title"));
    for (const [property, attribute] of [
      ["Subtitle", "subtitle"],
      ["ActionButtonContent", "action-button-content"],
      ["CloseButtonContent", "close-button-content"],
      ["PreferredPlacement", "preferred-placement"],
    ] as const) {
      const value = str(node, property);
      if (value) el.setAttribute(attribute, value);
    }
    if (flag(node, "IsLightDismissEnabled")) el.setAttribute("is-light-dismiss-enabled", "");
    const margin = node.p.PlacementMargin as { m?: number[] } | undefined;
    if (margin?.m) el.setAttribute("placement-margin", margin.m.join(","));
    const source = node.p.IconSource;
    if (isNode(source)) {
      if (source.t === "FontIconSource") el.setAttribute("icon-source", str(source, "Glyph"));
      if (source.t === "SymbolIconSource") {
        const symbol = enumValue(source, "Symbol");
        if (symbol !== undefined) el.setAttribute("icon-source", symbols[symbol] ?? "");
      }
    }
    const hero = node.p.HeroContent;
    if (isNode(hero)) {
      const content = render(hero);
      if (content) (el as HTMLElement & { heroContent: HTMLElement | null }).heroContent = content;
    }
  }
  if (name === "TitleBar") {
    const source = node.p.IconSource;
    if (isNode(source) && source.t === "ImageIconSource") {
      const image = str(source, "ImageSource");
      if (image) el.setAttribute("icon-source", assetUrl(image));
    }
    const right = node.p.RightHeader;
    if (isNode(right)) {
      const content = render(right);
      if (content) (el as HTMLElement & { rightHeader: HTMLElement | null }).rightHeader = content;
    }
  }
  if (name === "ToolTip") {
    el.setAttribute("text", str(node, "Content"));
    el.setAttribute("full-description", str(node, "FullDescription"));
    const placement = enumValue(node, "Placement");
    const names: Record<number, string> = {
      2: "bottom",
      4: "right",
      7: "mouse",
      9: "left",
      10: "top",
    };
    if (placement !== undefined) el.setAttribute("placement", names[placement] ?? "bottom");
    const rect = node.p.PlacementRect as { m?: number[] } | undefined;
    if (rect?.m) el.setAttribute("placement-rect", rect.m.join(","));
    const offset = num(node, "VerticalOffset");
    if (offset !== undefined) el.setAttribute("vertical-offset", String(offset));
  }
  if (name === "Popup") {
    const transitions = node.p.ChildTransitions;
    if (isNode(transitions)) {
      el.setAttribute(
        "child-transitions",
        transitions.c
          .filter(isNode)
          .map((child) => child.t)
          .join(" "),
      );
    }
    /* The content comes from the generic tail alone: childNodes takes the resolved list,
       or falls back to Child, so rendering p.Child here as well doubled the popup's
       content whenever the dump carried both. */
  }
  if (name === "Flyout" || name === "MenuFlyout") {
    const key = str(node, "Key");
    if (key) el.setAttribute("key", key);
    const placement = enumValue(node, "Placement");
    if (placement !== undefined) {
      el.setAttribute(
        "placement",
        [
          "top",
          "bottom",
          "left",
          "right",
          "full",
          "top",
          "top",
          "bottom",
          "bottom",
          "left",
          "left",
          "right",
          "right",
          "auto",
        ][placement] ?? "auto",
      );
    }
  }
  if (
    name === "MenuFlyout" ||
    name === "MenuBar" ||
    name === "MenuBarItem" ||
    name === "MenuFlyoutSubItem" ||
    name === "SplitMenuFlyoutItem" ||
    name === "Pivot"
  ) {
    for (const item of nodeList(node.p.Items)) {
      const child = render(item);
      if (child) el.append(child);
    }
  }
  if (name === "RadioMenuFlyoutItem" || name === "ToggleMenuFlyoutItem") {
    el.textContent = str(node, "Text");
    if (name === "RadioMenuFlyoutItem") el.setAttribute("group-name", str(node, "GroupName"));
    if (flag(node, "IsChecked")) el.setAttribute("checked", "");
  }
  if (name === "MenuFlyoutSubItem" || name === "SplitMenuFlyoutItem")
    el.setAttribute("text", str(node, "Text"));
  if (name === "MenuFlyoutItem" || name === "SplitMenuFlyoutItem") {
    if (name === "MenuFlyoutItem") el.textContent = str(node, "Text");
    else el.setAttribute("text", str(node, "Text"));
    const icon = str(node, "Icon") || glyphName(node.p.Icon);
    if (icon) el.setAttribute("icon", icon);
    const accelerator = acceleratorName(node);
    if (accelerator) el.setAttribute("accelerator", accelerator);
    const tag = str(node, "Tag");
    if (tag) el.setAttribute("tag", tag);
  }
  if (name === "CommandBarFlyout") {
    const key = str(node, "Key");
    if (key) el.setAttribute("key", key);
    const placement = enumValue(node, "Placement");
    if (placement !== undefined) {
      el.setAttribute(
        "placement",
        [
          "top",
          "bottom",
          "left",
          "right",
          "full",
          "top",
          "top",
          "bottom",
          "bottom",
          "left",
          "left",
          "right",
          "right",
          "auto",
        ][placement] ?? "auto",
      );
    }
    for (const [property, slot] of [
      ["PrimaryCommands", ""],
      ["SecondaryCommands", "secondary"],
    ] as const) {
      const commands = node.p[property];
      const list = Array.isArray(commands) ? commands : isNode(commands) ? [commands] : [];
      for (const command of list) {
        const child = command.t ? control(command, command.t) : null;
        if (child) {
          if (slot) child.setAttribute("slot", slot);
          el.append(child);
        }
      }
    }
  }
  if (name === "CommandBar") {
    const position = enumValue(node, "DefaultLabelPosition");
    if (position !== undefined)
      el.setAttribute("default-label-position", position === 1 ? "right" : "bottom");
    if (flag(node, "IsOpen") === true) el.setAttribute("is-open", "");
    for (const [property, slot] of [
      ["PrimaryCommands", ""],
      ["SecondaryCommands", "secondary"],
    ] as const) {
      const commands = node.p[property];
      const list = Array.isArray(commands) ? commands : isNode(commands) ? [commands] : [];
      for (const command of list) {
        const child = command.t ? control(command, command.t) : null;
        if (child) {
          if (slot) child.setAttribute("slot", slot);
          el.append(child);
        }
      }
    }
  }
  if (name === "SelectorBar" && Array.isArray(node.p.Items)) {
    for (const item of node.p.Items as XbfNode[]) {
      const child = item.t ? control(item, item.t) : null;
      if (child) el.append(child);
    }
  }
  if (name === "SelectorBarItem") {
    if (typeof node.p.Text === "string") el.textContent = node.p.Text;
    if (typeof node.p.Icon === "string") {
      el.setAttribute("icon", node.p.Icon);
    }
    if (node.p.IsSelected === true) el.setAttribute("selected", "");
  }
  frame(node, el);
  if (name === "ProgressRing" && el.style.background) {
    // ProgressRing::SetLottieBackgroundColor paints the circular track, not the host rectangle.
    (el as HTMLElement & { background: string }).background = el.style.background;
    el.style.removeProperty("background");
  }
  return el;
}

/* ---- dispatch ----------------------------------------------------------- */

/* The elements an x:Name points at, filled while the page renders. */
let context: {
  names: Map<string, HTMLElement>;
  commands: ReturnType<typeof collectXamlCommands>;
} | null = null;

function render(node: XbfNode): HTMLElement | null {
  const el = renderNode(node);
  if (el && node.n) el.dataset.xName = node.n;
  if (el && context && node.n) context.names.set(node.n, el);
  return el;
}

function renderNode(node: XbfNode): HTMLElement | null {
  const name = node.t;
  switch (name) {
    case "Page":
    case "ItemsPageBase":
    case "UserControl":
    case "Frame":
    case "SemanticZoom":
    case "Viewbox":
    case "ItemsControl":
    case "ContentPresenter": {
      const el = div("x-page");
      frame(node, el);
      return slot(el, childNodes(node));
    }
    case "WebView2": {
      /* WebView2Page.xaml:41 hosts the WinUI 3 docs in the Chromium control, and the
         ledger's stand-in for that host is an <iframe> with the same Source. src waits
         for the shell's load event: the suite's page scans key off load, and a load
         event must not wait on a cross-origin document. */
      const el = document.createElement("iframe");
      el.className = "x-web-view";
      el.title = "WebView2";
      frame(node, el);
      const source = str(node, "Source");
      if (source) {
        const assign = () => el.setAttribute("src", source);
        if (document.readyState === "complete") assign();
        else window.addEventListener("load", assign, { once: true });
      }
      return el;
    }
    case "RelativePanel":
      return relativePanel(node);
    case "SplitView": {
      /* CompactOverlay (SplitViewDisplayMode 2, controls2.idl): the content fills the area
         while the pane overlays it at the inline start, closed at CompactPaneLength and open
         at OpenPaneLength. The dump carries the two as the SplitView's named properties; the
         page's bindings write pane-open and the lengths the CSS reads. */
      const el = div("x-splitview");
      frame(node, el);
      const pane = isNode(node.p.Pane) ? render(node.p.Pane as XbfNode) : undefined;
      const content = isNode(node.p.Content) ? render(node.p.Content as XbfNode) : undefined;
      if (pane) {
        pane.classList.add("pane");
        el.append(pane);
      }
      if (content) {
        content.classList.add("content");
        el.append(content);
      }
      return el;
    }
    case "StackPanel":
      return stack(node);
    case "Grid":
      return grid(node);
    case "Canvas":
      return canvas(node);
    case "Border":
      return border(node);
    case "ScrollViewer":
    case "ScrollView":
      return scrollViewer(node);
    case "VariableSizedWrapGrid":
      return variableSizedWrapGrid(node);
    case "LayoutPanel":
      return slot(renderLayoutPanel(node), nodeList(node.p.Children));
    case "FeaturedTileLayout":
      return null;
    case "WrapPanel": {
      const el = div("x-stack");
      el.style.flexDirection = enumValue(node, "Orientation") === 1 ? "row" : "column";
      el.style.flexWrap = "wrap";
      frame(node, el);
      return slot(el, childNodes(node));
    }
    case "TextBlock":
      return textBlock(node);
    case "RichTextBlock":
      return control(node, name);
    case "Paragraph":
      return renderParagraph(node);
    case "Run":
    case "Span":
    case "Bold":
    case "Italic":
    case "Underline":
    case "Hyperlink":
    case "LineBreak":
      return renderInline(node);
    case "Image":
      return image(node);
    case "ImageIcon": {
      const el = image(node);
      el.className = "x-image-icon";
      el.alt = "";
      return el;
    }
    case "BitmapIcon":
      return bitmapIcon(node);
    // IconSource objects create an icon for their owner; they are not visual children.
    case "FontIconSource":
    case "SymbolIconSource":
    case "BitmapIconSource":
    case "ImageIconSource":
      return null;
    case "FontIcon":
      return icon(node, "FontIcon");
    case "SymbolIcon":
      return icon(node, "SymbolIcon");
    case "Rectangle":
    case "Ellipse":
      return shape(node, name);
    case "Line":
    case "Polyline":
    case "Polygon":
    case "Path":
    case "GeometryGroup":
    case "LineGeometry":
    case "EllipseGeometry":
    case "RectangleGeometry":
      return renderSvgShape(node);
    case "ControlExample":
      return controlExample(node);
    case "SampleCodePresenter":
      return renderSampleCodePresenter(node);
    case "ColorSelector":
      return renderColorSelector(node);
    case "AnimatedVisualPlayer":
      return renderAnimatedVisualPlayer(node);
    case "LottieLogo1":
      return null;
    case "SamplePage1":
    case "SamplePage2":
    case "SamplePage3":
      return render(samplePages[name].roots[0]);
    case "TypographyControl":
      return renderTypographyControl(node);
    case "CounterControl":
      return renderCounterControl(node);
    case "TemperatureConverterControl":
      return renderTemperatureConverter(node);
    case "ValidatedPasswordBox":
      return renderValidatedPasswordBox(node);
    case "SystemBackdropElement": {
      const el = document.createElement("winui-material");
      el.className = "x-backdrop-host";
      el.setAttribute("kind", "acrylic");
      el.style.display = "block";
      frame(node, el);
      return el;
    }
    case "DesktopAcrylicBackdrop":
    case "ThemeShadow":
    case "AnimatedSettingsVisualSource":
      return null;
    case "InlineColorPicker":
      return renderInlineColorPicker(node);
    case "CopyButton":
      return renderCopyButton(node);
    case "String":
    case "Double":
      return null;
    case "RadioButtons": {
      const el = div("x-page");
      frame(node, el);
      const items = nodeList(node.p.Items);
      return slot(el, items.length ? items : childNodes(node));
    }
    case "SampleThemeListener":
    case "DeferredElement": {
      const el = div("x-page");
      frame(node, el);
      return slot(el, childNodes(node));
    }
    case "PathIcon": {
      const el = div("x-path");
      el.innerHTML = `<svg viewBox="0 0 24 24"><path d="${str(node, "Data")}" /></svg>`;
      frame(node, el);
      return el;
    }
    /* These null cases mirror NON_VISUAL_TYPES in xaml/node.ts, which childNodes()
       filters out of a resolved children list so metadata cannot mask real content. */
    case "XamlUICommand":
    case "ExplorerItemTemplateSelector":
    case "MenuItemTemplateSelector":
    case "MyDataTemplateSelector":
    case "StringOrIntTemplateSelector":
      return null;
    case "CollectionViewSource":
    case "EmptyCollectionToObjectConverter":
    case "Binding":
    case "ResourceDictionary":
    case "Style":
    case "DataTemplate":
    case "ItemsPanelTemplate":
    case "UniformGridLayout":
    case "StackLayout":
    /* The ItemsRepeater layouts the samples name -- the page's binders configure the
       component's own layouts instead, and these nodes drew zero-height holes. */
    case "FlowLayout":
    case "VariedImageSizeLayout":
    case "ActivityFeedLayout":
    case "LinedFlowLayout":
    case "TransitionCollection":
    case "NavigationThemeTransition":
    case "SolidColorBrush":
    case "TranslateTransform":
    case "Color":
      return null;
    case "AnnotatedScrollBar":
      /* The ledger covers this control with the platform scroll affordance: the page's
         scroll container shows the native scrollbar, and the dump node drew an empty
         230x500 block beside the colored tiles (AnnotatedScrollBarPage.xaml:47-53). */
      return null;
    default: {
      const fallback = control(node, name);
      if (fallback) return fallback;
      const el = slot(div("x-unknown"), childNodes(node));
      el.dataset.type = name;
      return el;
    }
  }
}

/** Renders one sample page from its pruned XBF dump. */
export function renderSample(file: XbfFile, page = ""): HTMLElement {
  const root = div("x-sample");
  context = { names: new Map(), commands: collectXamlCommands(file.roots) };
  try {
    for (const node of file.roots) {
      const rendered = render(node);
      if (rendered) root.append(rendered);
    }
    // x:Bind is applied once the page exists, then kept live by the source controls.
    bindSample(file.roots, context.names);
    bindCustomUserControls(context.names);
    bindContentDialogSample(root, context.names);
    bindRepeatButtonSample(context.names);
    bindTabViewSample(root, context.names, (name) => render(samplePages[name].roots[0]));
    bindXamlResourcesSample(context.names);
    bindDesignGuidance(context.names);
    bindIconography(context.names);
    bindThemeShadow(context.names);
    bindLayoutPanel(context.names);
    bindTreeViewSample(context.names);
    bindMediaPlayerSample(context.names);
    bindShapeSample(context.names);
    bindListViewSample(context.names);
    bindRichTextSample(root, context.names, page);
    bindColorPickerSample(context.names);
    bindSplitViewSample(context.names);
    bindGridViewSample(context.names);
    bindPopupSample(context.names);
    bindComboBoxSample(context.names);
    bindBreadcrumbBarSample(context.names);
    bindNotificationSamples(context.names);
    bindTableViewSample(context.names);
    bindCalendarViewSample(context.names);
    bindAnnotatedScrollBarSample(context.names);
    bindPipsPagerSample(context.names);
    bindBindingSample(context.names);
    bindPullToRefreshSample(root);
    bindSwipeControlSample(root);
    bindThemeTransitionSample(context.names);
    bindStandardUICommandSample(context.names);
    bindFlipViewSample(root);
    bindEasingFunctionSample(context.names);
    bindAnimatedIconSample(context.names);
    bindInkSample(root, context.names);
    bindItemsViewSample(context.names);
    bindItemsRepeaterSample(context.names);
    bindTemplatesSample(root);
    bindAutoSuggestSample(context.names);
    bindMixedTextSample(root, page);
    bindResourceRefsSample(root, page);
    bindButtonSample(context.names);
    bindColorContrast(context.names);
    bindSystemBackdrop(context.names);
    bindAnimatedVisualPlayer(context.names);
    bindImplicitTransition(context.names);
    bindTitleBarSample(context.names);
    bindNavigationViewSample(context.names, (name) => render(samplePages[name].roots[0]));
    bindParallaxSample(context.names);
    bindXamlCommands(context.names, context.commands);
    /* VariableSizedWrapGridPage.xaml.cs: the selected RadioButton.Tag sets Orientation. */
    const orientationGroup = context.names.get("OrientationGroup");
    const variableGrid = context.names.get("Control1");
    if (orientationGroup && variableGrid?.classList.contains("x-variable-grid")) {
      orientationGroup.addEventListener("checked", (event) => {
        const selected = event.target as HTMLElement;
        applyVariableGridOrientation(variableGrid, selected.getAttribute("tag") === "Horizontal");
      });
    }
    /* CalendarViewPage.xaml.cs: the SelectionMode combo sets the calendar's mode. */
    const calendarMode = context.names.get("selectionMode");
    const calendarView = context.names.get("Control1");
    if (calendarMode && calendarView?.tagName.toLowerCase() === "winui-calendar-view") {
      calendarMode.addEventListener("selection-change", () => {
        const modes = ["none", "single", "multiple"];
        const index = (calendarMode as HTMLElement & { selectedIndex: number }).selectedIndex;
        if (modes[index]) calendarView.setAttribute("selection-mode", modes[index]);
      });
    }
    /* IconElementPage.xaml.cs: Checked and Unchecked both reapply the bitmap mask. */
    const monochrome = context.names.get("MonochromeButton");
    const slices = context.names.get("SlicesIcon");
    if (monochrome && slices?.classList.contains("x-bitmap-icon")) {
      monochrome.addEventListener("change", (event) => {
        paintBitmapMonochrome(slices, (event as CustomEvent<boolean | null>).detail === true);
      });
    }
    /* ProgressRingPage.xaml.cs: NumberBox writes Value; each ComboBox paints its own ring. */
    const progressValue = context.names.get("ProgressValue");
    const determinateRing = context.names.get("ProgressRing2") as
      (HTMLElement & { value: number; background: string }) | undefined;
    if (progressValue && determinateRing?.tagName === "WINUI-PROGRESS-RING") {
      progressValue.addEventListener("change", (event) => {
        determinateRing.value = (event as CustomEvent<number>).detail;
      });
    }
    for (const [comboName, ringName] of [
      ["BackgroundComboBox1", "ProgressRing1"],
      ["BackgroundComboBox2", "ProgressRing2"],
    ] as const) {
      const combo = context.names.get(comboName);
      const ring = context.names.get(ringName) as
        (HTMLElement & { background: string }) | undefined;
      if (!combo || ring?.tagName !== "WINUI-PROGRESS-RING") continue;
      combo.addEventListener("selection-change", (event) => {
        const selected = (event as CustomEvent<string>).detail;
        // ProgressRingPage.xaml.cs uses Windows.UI.Colors.LightGray (#FFD3D3D3).
        ring.background = selected === "LightGray" ? "#d3d3d3" : "transparent";
      });
    }
    /* RepeatButtonPage.xaml.cs RepeatButton_Click: increment the counter on every Click,
       including repeats, and announce it through the polite output live region. */
    const repeat = context.names.get("Control1");
    const output = context.names.get("Control1Output");
    if (repeat?.tagName === "WINUI-REPEAT-BUTTON" && output) {
      let clicks = 0;
      output.setAttribute("aria-live", "polite");
      repeat.addEventListener("invoke", () => {
        output.textContent = "Number of clicks: " + ++clicks;
      });
    }
    /* MenuFlyoutPage.xaml.cs: report the split item's primary or nested command text. */
    const saveSplit = context.names.get("SaveSplitItem");
    const splitOutput = context.names.get("Control3bOutput");
    if (saveSplit?.tagName === "WINUI-SPLIT-MENU-FLYOUT-ITEM" && splitOutput) {
      saveSplit.parentElement?.addEventListener("invoke", (event) => {
        const item = event.target as HTMLElement & { text?: string };
        splitOutput.textContent = "Clicked: " + (item.text || item.textContent?.trim());
      });
    }
    /* MenuFlyoutPage.xaml.cs MenuFlyoutItem_Click writes the selected sort Tag. */
    const sortHost = context.names.get("Control1");
    const sortOutput = context.names.get("Control1Output");
    const sortFlyout = sortHost?.querySelector<HTMLElement & { flyout?: HTMLElement }>(
      "winui-app-bar-button",
    )?.flyout;
    if (sortFlyout && sortOutput) {
      sortFlyout.addEventListener("invoke", (event) => {
        const item = event.target as HTMLElement;
        sortOutput.textContent = "Sort by: " + item.getAttribute("tag");
      });
    }
    /* MenuBarPage.xaml.cs OnElementClicked: each of the three named examples writes the
       clicked MenuFlyoutItem.Text to its own output block. */
    for (const [example, name] of [
      ["Example1", "SelectedOptionText"],
      ["Example2", "SelectedOptionText1"],
      ["Example3", "SelectedOptionText2"],
    ] as const) {
      const bar = context.names.get(example);
      const selected = context.names.get(name);
      if (bar?.tagName !== "WINUI-MENU-BAR" || !selected) continue;
      bar.addEventListener("invoke", (event) => {
        const item = event.target as HTMLElement;
        if (
          item.tagName !== "WINUI-MENU-FLYOUT-ITEM" &&
          item.tagName !== "WINUI-RADIO-MENU-FLYOUT-ITEM"
        )
          return;
        selected.textContent = "You clicked: " + item.textContent?.trim();
      });
    }
    /* CommandBarFlyoutPage.xaml.cs: a left click (transient) or a right-click (standard)
       shows CommandBarFlyout1 at the image, RightEdgeAlignedTop; each primary command's
       click writes "You clicked: <Label>" to SelectedOptionText. */
    const imageButton = context.names.get("myImageButton");
    const commandBarFlyout = context.names.get("CommandBarFlyout1");
    const flyoutOutput = context.names.get("SelectedOptionText");
    if (imageButton && commandBarFlyout?.tagName === "WINUI-COMMAND-BAR-FLYOUT") {
      const flyout = commandBarFlyout as HTMLElement & { show?: (anchor: Element) => void };
      const show = () => flyout.show?.(imageButton);
      imageButton.addEventListener("click", show);
      imageButton.addEventListener("contextmenu", (event) => {
        event.preventDefault();
        show();
      });
      flyout.addEventListener("invoke", (event) => {
        const item = event.target as HTMLElement;
        if (flyoutOutput && item.tagName === "WINUI-APP-BAR-BUTTON") {
          flyoutOutput.textContent = "You clicked: " + item.getAttribute("label");
        }
      });
    }
    /* CheckBoxPage.xaml.cs: the two-state and three-state boxes write their state to the
       output block; the select-all example keeps OptionsAllCheckBox in step with the three
       options (all checked → checked, all unchecked → unchecked, mixed → indeterminate),
       and the load runs SetCheckedState with Option2 pre-checked. */
    type Checkable = HTMLElement & { checked: boolean; indeterminate: boolean };
    const stateOf = (event: Event) => (event as CustomEvent).detail as boolean | null;
    const boxNames = context.names;
    const boxIn = (example: string) => boxNames.get(example)?.querySelector("winui-checkbox");
    const twoState = boxIn("Example1");
    const twoStateOut = boxNames.get("TwoStateOutput");
    if (twoState && twoStateOut) {
      twoState.addEventListener("change", (event) => {
        twoStateOut.textContent = stateOf(event)
          ? "You checked the box."
          : "You unchecked the box.";
      });
    }
    const threeState = boxIn("Example2");
    const threeStateOut = boxNames.get("ThreeStateOutput");
    if (threeState && threeStateOut) {
      threeState.addEventListener("change", (event) => {
        const state = stateOf(event);
        threeStateOut.textContent =
          state === null
            ? "CheckBox state is indeterminate."
            : state
              ? "CheckBox is checked."
              : "CheckBox is unchecked.";
      });
    }
    const allBox = boxNames.get("OptionsAllCheckBox") as Checkable | undefined;
    const options = ["Option1CheckBox", "Option2CheckBox", "Option3CheckBox"]
      .map((name) => boxNames.get(name) as Checkable | undefined)
      .filter((el): el is Checkable => !!el);
    if (allBox && options.length === 3) {
      const syncOptions = () => {
        const states = options.map((option) => option.checked);
        allBox.checked = states.every(Boolean);
        allBox.indeterminate = !states.every(Boolean) && states.some(Boolean);
      };
      allBox.addEventListener("change", (event) => {
        const state = stateOf(event);
        if (state === null) {
          /* SelectAll_Indeterminate: all three true is not a state this box can hold. */
          if (options.every((option) => option.checked)) {
            allBox.checked = false;
            allBox.indeterminate = false;
          }
          return;
        }
        for (const option of options) {
          option.checked = state;
          option.indeterminate = false;
        }
      });
      for (const option of options) option.addEventListener("change", syncOptions);
      syncOptions();
    }
    /* ExpanderPage.xaml.cs: the combo sets Expander1's ExpandDirection; Up also moves its
       vertical alignment to the bottom of the example, Down back to the top. */
    const dirCombo = context.names.get("ExpandDirectionComboBox");
    const expander1 = context.names.get("Expander1");
    if (dirCombo && expander1) {
      dirCombo.addEventListener("selection-change", () => {
        const up = (dirCombo as HTMLElement & { selectedIndex: number }).selectedIndex === 1;
        expander1.setAttribute("expand-direction", up ? "Up" : "Down");
        expander1.style.verticalAlign = up ? "bottom" : "top";
      });
    }
    /* InfoBarPage.xaml.cs: the severity combo repaints TestInfoBar1, the message and action
       combos retext TestInfoBar2. The DisplayMessage/DisplayButton readouts are the
       gallery's own ControlExampleSubstitution controls, which the demo does not render. */
    const severityCombo = context.names.get("SeverityComboBox");
    const testInfoBar1 = context.names.get("TestInfoBar1");
    if (severityCombo && testInfoBar1) {
      const severities = ["informational", "success", "warning", "error"];
      severityCombo.addEventListener("selection-change", () => {
        const index = (severityCombo as HTMLElement & { selectedIndex: number }).selectedIndex;
        if (severities[index]) testInfoBar1.setAttribute("severity", severities[index]);
      });
    }
    const messageCombo = context.names.get("MessageComboBox");
    const testInfoBar2 = context.names.get("TestInfoBar2") as
      (HTMLElement & { actionButton: HTMLElement | null }) | undefined;
    if (messageCombo && testInfoBar2) {
      const messages = [
        "A short essential app message.",
        "A long essential app message for your users to be informed of, acknowledge, or take action on. Lorem ipsum dolor sit amet, consectetur adipiscing elit. Proin dapibus dolor vitae justo rutrum, ut lobortis nibh mattis. Aenean id elit commodo, semper felis nec.",
      ];
      messageCombo.addEventListener("selection-change", () => {
        const index = (messageCombo as HTMLElement & { selectedIndex: number }).selectedIndex;
        if (index === 0 || index === 1) testInfoBar2.setAttribute("message", messages[index]);
      });
    }
    const actionCombo = context.names.get("ActionButtonComboBox");
    if (actionCombo && testInfoBar2) {
      actionCombo.addEventListener("selection-change", () => {
        const index = (actionCombo as HTMLElement & { selectedIndex: number }).selectedIndex;
        if (index === 0) {
          testInfoBar2.actionButton = null;
        } else if (index === 1) {
          const button = document.createElement("winui-button");
          button.textContent = "Action";
          testInfoBar2.actionButton = button;
        } else if (index === 2) {
          const link = document.createElement("winui-hyperlink-button");
          link.textContent = "Informational link";
          testInfoBar2.actionButton = link;
        }
      });
    }
    /* HyperlinkButtonPage.xaml: the disable checkbox flips Control1's IsEnabled through an
       x:Bind, and Control2's click navigates to the ToggleButton page via MainWindow
       (HyperlinkButtonPage.xaml.cs GoToHyperlinkButton_Click). */
    const disableBox = context.names.get("DisableControl1");
    const navHyperlink = context.names.get("Control1");
    if (disableBox && navHyperlink?.tagName === "WINUI-HYPERLINK-BUTTON") {
      disableBox.addEventListener("change", (event) => {
        const checked = (event as CustomEvent<boolean | null>).detail === true;
        if (checked) navHyperlink.setAttribute("disabled", "");
        else navHyperlink.removeAttribute("disabled");
      });
    }
    const goToToggle = context.names.get("Control2");
    if (goToToggle?.tagName === "WINUI-HYPERLINK-BUTTON") {
      goToToggle.addEventListener("click", () => {
        document.dispatchEvent(new CustomEvent("navigate-to", { detail: "ToggleButton" }));
      });
    }
    /* ImagePage.xaml.cs ImageStretch_Checked: the radio group sets StretchImage.Stretch;
       StretchNone starts checked (ImagePage.xaml:42), so the sample image begins at its
       natural size rather than the CSS contain default. */
    const stretchImage = context.names.get("StretchImage");
    if (stretchImage?.tagName === "IMG") {
      const fits: [string, string][] = [
        ["StretchNone", "none"],
        ["StretchFill", "fill"],
        ["StretchUniform", "contain"],
        ["StretchUniformToFill", "cover"],
      ];
      for (const [name, fit] of fits) {
        const radio = context.names.get(name) as (HTMLElement & { checked: boolean }) | undefined;
        if (!radio) continue;
        radio.addEventListener("checked", () => {
          if (radio.checked) (stretchImage as HTMLImageElement).style.objectFit = fit;
        });
        if (radio.checked) (stretchImage as HTMLImageElement).style.objectFit = fit;
      }
    }
  } finally {
    context = null;
  }
  fillPendingGlyphs(root);
  return root;
}
