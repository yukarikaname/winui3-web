import {
  WEIGHT,
  childNodes,
  enumValue,
  nodeList,
  num,
  paint,
  str,
  type XbfNode,
} from "./xaml/node.js";
import { fontStyle, fontWeight } from "../src/internal/text.js";

function inlineNodes(node: XbfNode): XbfNode[] {
  const declared = nodeList(node.p.Inlines);
  return declared.length ? declared : childNodes(node);
}

/** TextElement properties shared by Run, Span and Hyperlink. */
function inlineFrame(node: XbfNode, element: HTMLElement) {
  const style = enumValue(node, "FontStyle");
  if (style !== undefined) element.style.fontStyle = fontStyle(String(style));
  const weight = str(node, "FontWeight");
  if (weight) element.style.fontWeight = WEIGHT[weight] ?? fontWeight(weight);
  const size = num(node, "FontSize");
  if (size !== undefined) element.style.fontSize = `${size}px`;
  const family = str(node, "FontFamily");
  if (family) element.style.fontFamily = family;
  paint(node, element, "Foreground", "color");
  return element;
}

export function renderInline(node: XbfNode): HTMLElement {
  let element: HTMLElement;
  if (node.t === "Hyperlink") {
    const link = document.createElement("a");
    link.href = str(node, "NavigateUri");
    link.style.color = "var(--winui-accent)";
    element = link;
  } else if (node.t === "LineBreak") {
    return document.createElement("br");
  } else if (node.t === "Bold") {
    element = document.createElement("strong");
    element.style.fontWeight = "700";
  } else if (node.t === "Italic") {
    element = document.createElement("em");
  } else if (node.t === "Underline") {
    element = document.createElement("u");
  } else {
    element = document.createElement("span");
  }
  inlineFrame(node, element);
  const text = str(node, "Text");
  if (text) element.append(document.createTextNode(text));
  for (const child of inlineNodes(node)) element.append(renderInline(child));
  return element;
}

/** Paragraph has no default margin in RichTextBlock's document model. */
export function renderParagraph(node: XbfNode): HTMLParagraphElement {
  const paragraph = document.createElement("p");
  const text = str(node, "Text");
  if (text) paragraph.append(document.createTextNode(text));
  const inlines = inlineNodes(node);
  /* The dump strips a paragraph's raw text and the text of plain inline elements -- the
     ItemsView page's first paragraph arrives empty -- so every rendered paragraph is
     marked for the mixed-text patcher, which compares fingerprints before touching it. */
  paragraph.dataset.mixedText = "1";
  for (const child of inlines) paragraph.append(renderInline(child));
  return paragraph;
}
