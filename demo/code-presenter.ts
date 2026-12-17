import { assetUrl } from "./base.js";
import { flag, frame, isNode, nodeList, str, type XbfNode } from "./xaml/node.js";

function normalizeCode(source: string) {
  // SampleCodePresenter.FormatAndRenderSampleFromString trims leading newlines and every line's end.
  return source
    .replace(/^\n+/, "")
    .trimEnd()
    .split("\n")
    .map((line) => line.trimEnd())
    .join("\n");
}

function animateCopyButton(button: HTMLElement, message: string) {
  const content = button.querySelector(".copy-content");
  const success = button.querySelector(".copy-success");
  // CopyButton.xaml: 1.433s content and 1.3s success-glyph timelines.
  content?.animate(
    [
      { opacity: 1, offset: 0 },
      { opacity: 0, offset: 0.133 / 1.433 },
      { opacity: 0, offset: 1.3 / 1.433 },
      { opacity: 1, offset: 1 },
    ],
    { duration: 1433 },
  );
  success?.animate(
    [
      { opacity: 0, offset: 0.133 / 1.3 },
      { opacity: 1, offset: 0.267 / 1.3 },
      { opacity: 1, offset: 1.167 / 1.3 },
      { opacity: 0, offset: 1 },
    ],
    { duration: 1300 },
  );
  button.setAttribute("aria-label", message);
}

function copyButton(node?: XbfNode): HTMLElement {
  const button = document.createElement("winui-button");
  button.className = "x-copy-button";
  button.setAttribute("aria-label", "Copy to clipboard");
  button.setAttribute("title", "Copy to clipboard");
  const content = document.createElement("span");
  content.className = "copy-content";
  content.textContent = "\uE8C8";
  const success = document.createElement("span");
  success.className = "copy-success";
  success.textContent = "\uE73E";
  success.style.opacity = "0";
  button.append(content, success);
  const message = node
    ? str(node, "CopiedMessage") || "Copied to clipboard"
    : "Copied to clipboard";
  button.addEventListener("click", () => animateCopyButton(button, message));
  return button;
}

/** Gallery CopyButton with its actual content and CopiedMessage. */
export function renderCopyButton(node: XbfNode): HTMLElement {
  const button = copyButton(node);
  const content = button.querySelector(".copy-content")!;
  content.textContent = str(node, "Content") || "\uE8C8";
  for (const child of nodeList(node.p.Content)) {
    if (child.t === "FontIcon") content.textContent = str(child, "Glyph");
  }
  frame(node, button);
  return button;
}

export interface SampleCodePresenterElement extends HTMLElement {
  setCode: (source: string) => void;
}

/** SampleCodePresenter: normalized code, optional file loading, copy and Inline scrolling. */
export function renderSampleCodePresenter(node: XbfNode): HTMLElement | null {
  const codeValue = node.p.Code;
  let code =
    typeof codeValue === "string" ? codeValue : isNode(codeValue) ? str(codeValue, "Value") : "";
  const sourceFile = str(node, "CodeSourceFile");
  const root = document.createElement("div") as unknown as SampleCodePresenterElement;
  root.className = "x-code-presenter";
  root.style.position = "relative";
  const pre = document.createElement("pre");
  pre.className = "x-code-body";
  const inline = str(node, "SampleType") === "Inline";
  pre.style.overflowX = inline ? "hidden" : "auto";
  root.append(pre);
  if (flag(node, "IsCopyButtonVisible") !== false) root.append(copyButton(node));
  root.querySelector("winui-button")?.addEventListener("click", () => {
    void navigator.clipboard?.writeText(code).catch(() => {});
  });
  const show = (source: string) => {
    code = normalizeCode(source);
    pre.textContent = code;
  };
  root.setCode = show;
  if (code) show(code);
  else if (sourceFile) {
    void fetch(assetUrl("Samples/SampleCode/" + sourceFile.replace(/\\/g, "/")))
      .then((response) => (response.ok ? response.text() : ""))
      .then((source) => {
        if (source) show(source);
      });
  }
  frame(node, root);
  return root;
}
