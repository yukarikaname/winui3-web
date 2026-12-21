import { assetUrl } from "./base.js";
import { iconMarkup } from "../src/internal/icons.js";
import { explorerItems, workItems } from "./tree-view-data.generated.js";

interface ExplorerNode {
  Name: string;
  Type?: "Folder" | "File";
  Children: readonly ExplorerNode[];
}

type TreeElement = HTMLElement & {
  itemTemplate?: unknown;
  itemTemplateSelector?: unknown;
};

function node(item: ExplorerNode): HTMLElement {
  const element = document.createElement("winui-tree-view-item") as unknown as HTMLElement & {
    data: ExplorerNode;
  };
  element.data = item;
  element.setAttribute("value", item.Name);
  element.setAttribute("aria-label", item.Name);
  if (item.Children.length) {
    element.setAttribute("expandable", "");
    element.setAttribute("expanded", "");
    for (const child of item.Children) {
      const nested = node(child);
      nested.setAttribute("slot", "children");
      element.append(nested);
    }
  }
  return element;
}

function explorerTemplate(item: ExplorerNode): HTMLElement {
  const row = document.createElement("span");
  row.className = "x-explorer-node";
  row.style.display = "inline-flex";
  row.style.alignItems = "center";
  if (item.Type === "Folder") {
    const image = document.createElement("img");
    image.src = assetUrl("Assets/SampleMedia/folder.png");
    image.width = 20;
    image.alt = "";
    row.append(image);
  } else {
    const glyph = document.createElement("span");
    glyph.className = "x-glyph";
    glyph.setAttribute("aria-hidden", "true");
    /* The template's FontIcon glyph (E8A5 document, TreeViewPage.xaml:29) draws from the
       committed icon set's outlines; the Segoe font the gallery paints it with exists
       only on Windows. */
    glyph.innerHTML = iconMarkup("Document");
    row.append(glyph);
  }
  const spacing = document.createElement("span");
  spacing.style.marginInlineEnd = "10px";
  const name = document.createElement("span");
  name.textContent = item.Name;
  row.append(spacing, name);
  return row;
}

/** TreeViewPage.xaml.cs: initialize all four trees and their two data templates. */
export function bindTreeViewSample(names: Map<string, HTMLElement>) {
  const fileTree = names.get("FileTree") as TreeElement | undefined;
  if (fileTree) {
    fileTree.itemTemplateSelector = (item: ExplorerNode) => (value: ExplorerNode) =>
      explorerTemplate(value ?? item);
    fileTree.replaceChildren(...explorerItems.map(node));
  }
  const dataBound = names.get("TreeView1") as TreeElement | undefined;
  if (dataBound) {
    dataBound.itemTemplate = (item: ExplorerNode) => item.Name;
    dataBound.replaceChildren(...explorerItems.map(node));
  }
  for (const name of ["sampleTreeView", "sampleTreeView2"]) {
    const tree = names.get(name);
    if (tree) tree.replaceChildren(...workItems.map(node));
  }
}
