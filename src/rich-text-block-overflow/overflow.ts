// The linked-text overflow model from RichTextBlockOverflow.cpp, expressed with the browser's own
// text layout. WinUI's BlockLayoutEngine breaks the master's blocks across the container chain at
// each container's bottom edge; here a hidden measurer wraps the same content at the same width and
// a word-boundary binary search finds the offset that fills each container. The master keeps its
// original light-DOM blocks (hidden while flowing) so a resize can re-run the whole flow.

type Link = { container: HTMLElement; content: HTMLElement };

const shadowContent = (el: HTMLElement): HTMLElement | null =>
  (el as unknown as { renderRoot?: ParentNode }).renderRoot?.querySelector<HTMLElement>(
    ".overflow-content",
  ) ?? null;

/** master -> firstOverflowContainer -> secondOverflowContainer, guarding against cycles. */
function chainFrom(master: HTMLElement): Link[] {
  const links: Link[] = [];
  const seen = new Set<HTMLElement>();
  let current: HTMLElement | null = master;
  while (current && !seen.has(current)) {
    seen.add(current);
    const content = shadowContent(current);
    if (content) links.push({ container: current, content });
    current =
      (current as unknown as { overflowContentTarget?: HTMLElement | null })
        .overflowContentTarget ?? null;
  }
  return links;
}

function textLength(root: Node): number {
  let length = 0;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode() as Text | null;
  while (node) {
    length += node.length;
    node = walker.nextNode() as Text | null;
  }
  return length;
}

function flattenText(root: Node): string {
  let text = "";
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode();
  while (node) {
    text += node.nodeValue;
    node = walker.nextNode();
  }
  return text;
}

/** Offsets at the start of each word, so a split never cuts a word in half. */
function wordStarts(text: string): number[] {
  const offsets = [0];
  let index = 0;
  while (index < text.length) {
    if (/\s/.test(text[index])) {
      while (index < text.length && /\s/.test(text[index])) index += 1;
    } else {
      offsets.push(index);
      while (index < text.length && !/\s/.test(text[index])) index += 1;
    }
  }
  return offsets;
}

function findTextAtOffset(root: Node, offset: number): { node: Text; at: number } | null {
  let remaining = offset;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let node = walker.nextNode() as Text | null;
  while (node) {
    if (remaining <= node.length) return { node, at: remaining };
    remaining -= node.length;
    node = walker.nextNode() as Text | null;
  }
  return null;
}

function extractAll(content: HTMLElement): DocumentFragment {
  const fragment = document.createDocumentFragment();
  while (content.firstChild) fragment.append(content.firstChild);
  return fragment;
}

/** Removes content[0..offset) from `content` and returns it; `content` keeps the remainder. */
function splitAt(content: HTMLElement, offset: number): DocumentFragment {
  const total = textLength(content);
  if (offset <= 0) return document.createDocumentFragment();
  if (offset >= total) return extractAll(content);
  const found = findTextAtOffset(content, offset);
  if (!found) return extractAll(content);
  const range = document.createRange();
  range.setStart(content, 0);
  range.setEnd(found.node, found.at);
  return range.extractContents();
}

function hasText(node: Node): boolean {
  return (node.textContent ?? "").trim().length > 0;
}

/**
 * Splits `content` so the returned prefix is the longest word-aligned run whose natural height at
 * `width` fits `height`. `content` is left holding the remainder for the next container.
 */
function splitToFit(
  content: HTMLElement,
  width: number,
  height: number,
  measurer: HTMLElement,
): DocumentFragment {
  const total = textLength(content);
  if (total === 0) return document.createDocumentFragment();
  const measure = (offset: number): boolean => {
    const prefix = splitAt(content.cloneNode(true) as HTMLElement, offset);
    measurer.style.width = width + "px";
    measurer.replaceChildren(prefix);
    return measurer.scrollHeight <= height;
  };
  if (measure(total)) return extractAll(content);
  const starts = wordStarts(flattenText(content));
  let low = 0;
  let high = starts.length - 1;
  let best = 0;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (measure(starts[middle])) {
      best = starts[middle];
      low = middle + 1;
    } else {
      high = middle - 1;
    }
  }
  return splitAt(content, best);
}

/* The flow re-runs when a container's box changes -- BlockLayoutEngine re-flows the blocks on
   resize -- so each master watches its chain. observe() fires once immediately; the size key
   recorded by the last flow makes that first notification a no-op. */
const observers = new WeakMap<HTMLElement, ResizeObserver>();
const flowedSizes = new WeakMap<HTMLElement, string>();

function containerSizes(links: Link[]): string {
  return links
    .map((link) => link.container.clientWidth + "x" + link.container.clientHeight)
    .join(",");
}

/**
 * Flows the master's blocks across its overflow chain. Call once the master's content and the
 * OverflowContentTarget links are in place and the containers are laid out; from then on the
 * chain watches itself and re-flows on resize.
 */
export function flowRichTextOverflow(master: HTMLElement): void {
  const links = chainFrom(master);
  if (links.length < 2) return;
  observers.get(master)?.disconnect();
  const observer = new ResizeObserver(() => {
    if (containerSizes(chainFrom(master)) === flowedSizes.get(master)) return;
    flowRichTextOverflow(master);
  });
  observers.set(master, observer);
  for (const link of links) observer.observe(link.container);
  // Reveal the slice container before measuring: it is display:none until the master flows, so
  // reading its width first would always be zero and the flow would never start.
  master.toggleAttribute("overflow-flowing", true);
  const width = shadowContent(links[0].container)?.clientWidth ?? 0;
  if (width === 0) {
    requestAnimationFrame(() => flowRichTextOverflow(master));
    return;
  }
  const source = document.createElement("div");
  for (const child of master.children) source.append(child.cloneNode(true));

  const measurer = document.createElement("div");
  measurer.className = "overflow-measure";
  (master as unknown as { renderRoot: ParentNode }).renderRoot.append(measurer);

  let remaining = source;
  try {
    for (let index = 0; index < links.length; index++) {
      const link = links[index];
      const contentWidth = shadowContent(link.container)?.clientWidth ?? width;
      const height = link.container.clientHeight;
      const prefix = splitToFit(remaining, contentWidth, height, measurer);
      link.content.replaceChildren(prefix);
      const isLast = index === links.length - 1;
      link.container.toggleAttribute("is-text-trmed", isLast && hasText(remaining));
      if (!hasText(remaining)) {
        for (let rest = index + 1; rest < links.length; rest++) {
          links[rest].content.replaceChildren();
          links[rest].container.removeAttribute("is-text-trmed");
        }
        break;
      }
    }
  } finally {
    measurer.remove();
  }
  flowedSizes.set(master, containerSizes(links));
}
