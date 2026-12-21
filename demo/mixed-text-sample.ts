/* The XBF dump keeps a Run's Text only when the Run carries attributes of its own; raw
   text nodes and the text of plain Bold/Italic/Underline/Span/Hyperlink content are
   stripped, so mixed-content paragraphs reach the page as skeletons -- the GridView
   description arrives as a lone LineBreak and the ItemsView RichTextBlock as four empty
   Bolds. tools/mixed-text.py rebuilds every mixed block from the gallery's page XAML;
   this patcher walks the marked blocks ([data-mixed-text], set by the TextBlock and
   Paragraph renderers) against those trees in document order, compares the structural
   fingerprint first, and replaces a block only when its text disagrees -- a block the
   dump carried fully is left untouched. */
import { mixedTextPages } from "./mixed-text.generated.js";
import { renderInline, renderParagraph } from "./inline-text.js";
import type { XbfNode } from "./xaml/node.js";

/* The tags renderInline produces, per inline element type. */
const TAG_OF: Record<string, string> = {
  Run: "span",
  Span: "span",
  Bold: "strong",
  Italic: "em",
  Underline: "u",
  Hyperlink: "a",
  LineBreak: "br",
};

/* The structural fingerprint skips the plain Runs the generator adds back: the dump's
   skeleton never carried them, so only attributed Runs, Span, Bold, Italic, Underline,
   Hyperlink and LineBreak appear on both sides of the comparison. */
function fingerprint(nodes: XbfNode[] | undefined): string {
  return (nodes ?? [])
    .filter(
      (node) =>
        node.t !== "Run" ||
        node.p?.FontFamily ||
        node.p?.FontWeight ||
        node.p?.FontStyle ||
        node.p?.FontSize ||
        node.p?.Foreground,
    )
    .map((node) => TAG_OF[node.t] ?? "?")
    .join(",");
}

function inlinesOf(node: XbfNode): XbfNode[] {
  return (node.p?.Inlines ?? []) as XbfNode[];
}

function textOf(nodes: XbfNode[] | undefined): string {
  let text = "";
  for (const node of nodes ?? []) {
    if (node.p?.Text) text += node.p.Text;
    text += textOf(inlinesOf(node));
  }
  return text;
}

const normalize = (value: string) => value.replace(/\s+/g, " ").trim();

export function bindMixedTextSample(root: HTMLElement) {
  const page = new URLSearchParams(location.search).get("page") ?? "";
  const entries = mixedTextPages[page];
  const blocks = [...root.querySelectorAll<HTMLElement>("[data-mixed-text]")];
  if (!entries || blocks.length === 0) return;

  let index = 0;
  for (const block of blocks) {
    /* Advance past entries whose structure cannot be this block -- the dump lost a whole
       subtree on one side, and the fingerprints keep the two walks honest. */
    const blockFingerprint = [...block.children]
      .map((child) => child.tagName.toLowerCase())
      .join(",");
    while (index < entries.length && fingerprint(inlinesOf(entries[index])) !== blockFingerprint) {
      index++;
    }
    if (index >= entries.length) return;
    const entry = entries[index];
    index++;
    const inlines = inlinesOf(entry);
    const expected = normalize(textOf(inlines));
    if (normalize(block.textContent ?? "") === expected) continue;
    if (block.tagName === "P") block.replaceWith(renderParagraph(entry));
    else block.replaceChildren(...inlines.map(renderInline));
  }
}
