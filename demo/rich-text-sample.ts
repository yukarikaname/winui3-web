import { richTextBlocks } from "./rich-text-content.generated.js";
import { renderParagraph } from "./inline-text.js";

const COLORS: Record<string, string> = {
  Yellow: "yellow",
  Red: "red",
  Blue: "blue",
};

/** RichTextBlockPage.xaml.cs: TextRange(StartIndex=28, Length=11) and one highlighter. */
function highlight(block: HTMLElement, color: string) {
  const paragraph = block.querySelector("p");
  if (!paragraph) return;
  const text = paragraph.textContent ?? "";
  const before = text.slice(0, 28);
  const selected = text.slice(28, 39);
  const after = text.slice(39);
  const mark = document.createElement("span");
  mark.className = "x-text-highlight";
  mark.style.backgroundColor = color;
  mark.textContent = selected;
  paragraph.replaceChildren(document.createTextNode(before), mark, document.createTextNode(after));
}

export function bindRichTextSample(root: HTMLElement, names: Map<string, HTMLElement>) {
  const named = names.get("TextHighlightingRichTextBlock");
  if (!named) return;
  const blocks = [...root.querySelectorAll<HTMLElement>("winui-rich-text-block")];
  for (const [index, block] of blocks.entries()) {
    const source = richTextBlocks[index];
    if (source) block.replaceChildren(...source.map(renderParagraph));
  }
  highlight(named, COLORS.Yellow);
  const combo = named.closest(".x-example")?.querySelector("winui-combo-box");
  combo?.addEventListener("selection-change", (event) => {
    const value = String((event as CustomEvent<string>).detail);
    const color = COLORS[value];
    if (color) highlight(named, color);
  });
}
