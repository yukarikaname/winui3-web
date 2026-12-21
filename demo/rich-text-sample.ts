import { richTextBlocks } from "./rich-text-content.generated.js";
import { renderParagraph } from "./inline-text.js";
import { flowRichTextOverflow } from "../src/rich-text-block-overflow/overflow.js";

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

export function bindRichTextSample(root: HTMLElement, names: Map<string, HTMLElement>, page = "") {
  const blocks = [...root.querySelectorAll<HTMLElement>("winui-rich-text-block")];
  /* The generated paragraphs belong to the RichTextBlock page, whose dump loses its
     Blocks' text; other pages' RichTextBlocks (the ItemsView example) render their own
     dump Blocks and keep them, the mixed-text patcher restoring their text. The page
     name comes from the caller -- the demo navigates in-app and the URL keeps no
     ?page= once the shell has loaded. */
  const pageName = page || (new URLSearchParams(location.search).get("page") ?? "");
  if (pageName === "RichTextBlock") {
    for (const [index, block] of blocks.entries()) {
      const source = richTextBlocks[index];
      if (source) block.replaceChildren(...source.map(renderParagraph));
    }
  }
  const named = names.get("TextHighlightingRichTextBlock");
  if (named) {
    highlight(named, COLORS.Yellow);
    const combo = named.closest(".x-example")?.querySelector("winui-combo-box");
    combo?.addEventListener("selection-change", (event) => {
      const value = String((event as CustomEvent<string>).detail);
      const color = COLORS[value];
      if (color) highlight(named, color);
    });
  }
  // The dump's connection table only records bindings for named elements, and the master
  // RichTextBlock is unnamed, so its OverflowContentTarget is lost. Link it structurally: the
  // master flows into the first overflow container in document order.
  const wired = new Set<HTMLElement>();
  for (const overflow of root.querySelectorAll("winui-rich-text-block-overflow")) {
    const example = overflow.closest<HTMLElement>(".x-example");
    if (!example || wired.has(example)) continue;
    wired.add(example);
    const master = example.querySelector("winui-rich-text-block");
    const first = example.querySelector("winui-rich-text-block-overflow");
    if (master && first && !master.overflowContentTarget) master.overflowContentTarget = first;
  }
  // OverflowContentTarget links are set by the binding pass; flow once the blocks are laid out.
  for (const block of blocks) {
    if ((block as HTMLElement & { overflowContentTarget?: unknown }).overflowContentTarget) {
      requestAnimationFrame(() => flowRichTextOverflow(block));
    }
  }
}
