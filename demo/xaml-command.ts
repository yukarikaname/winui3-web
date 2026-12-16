import { symbols } from "../src/internal/symbols.js";
import { enumValue, isNode, nodeList, str, type XbfNode } from "./xaml/node.js";

export interface XamlCommand {
  label: string;
  description: string;
  iconGlyph: string;
  accelerator: string;
  execute: (parameter?: unknown) => void;
  onExecute?: (parameter?: unknown) => void;
}

export function acceleratorName(node: XbfNode): string {
  const accelerator = nodeList(node.p.KeyboardAccelerators)[0];
  if (!accelerator) return "";
  const key = enumValue(accelerator, "Key");
  if (key === undefined) return "";
  const modifiers = enumValue(accelerator, "Modifiers") ?? 0;
  return [
    modifiers & 1 ? "Ctrl" : "",
    modifiers & 2 ? "Alt" : "",
    modifiers & 4 ? "Shift" : "",
    modifiers & 8 ? "Meta" : "",
    key === 46 ? "Delete" : String.fromCharCode(key),
  ]
    .filter(Boolean)
    .join("+");
}

/** Resources are collected before rendering so Command="{StaticResource ...}" always resolves. */
export function collectXamlCommands(roots: XbfNode[]) {
  const commands = new Map<string, XamlCommand>();
  const seen = new Set<XbfNode>();
  const visit = (node: XbfNode) => {
    if (seen.has(node)) return;
    seen.add(node);
    if (node.t === "XamlUICommand" && node.n) {
      const source = node.p.IconSource;
      let iconGlyph = "";
      if (isNode(source)) {
        if (source.t === "FontIconSource") iconGlyph = str(source, "Glyph");
        if (source.t === "SymbolIconSource") {
          const symbol = enumValue(source, "Symbol");
          if (symbol !== undefined) iconGlyph = symbols[symbol] ?? "";
        }
      }
      const command: XamlCommand = {
        label: str(node, "Label"),
        description: str(node, "Description"),
        iconGlyph,
        accelerator: acceleratorName(node),
        execute(parameter) {
          // XamlUICommand_Partial.cpp starts CanExecute at true and raises ExecuteRequested.
          command.onExecute?.(parameter);
        },
      };
      commands.set(node.n, command);
    }
    for (const child of node.c) visit(child);
    for (const value of Object.values(node.p)) {
      if (isNode(value)) visit(value);
      else if (Array.isArray(value)) {
        for (const item of value) if (isNode(item)) visit(item);
      }
    }
  };
  for (const root of roots) visit(root);
  return commands;
}

function matchesAccelerator(event: KeyboardEvent, accelerator: string) {
  const parts = accelerator.split("+");
  const key = parts.pop();
  return (
    event.ctrlKey === parts.includes("Ctrl") &&
    event.altKey === parts.includes("Alt") &&
    event.shiftKey === parts.includes("Shift") &&
    event.metaKey === parts.includes("Meta") &&
    (key === "Delete" ? event.key === "Delete" : event.key.toUpperCase() === key)
  );
}

/** The named XamlUICommandPage handler and its accelerator's live-tree scope. */
export function bindXamlCommands(
  names: Map<string, HTMLElement>,
  commands: Map<string, XamlCommand>,
) {
  const command = commands.get("CustomXamlUICommand");
  const button = names.get("CustomButton");
  const output = names.get("XamlUICommandOutput");
  if (!command || !button || !output) return;
  output.setAttribute("aria-live", "polite");
  command.onExecute = () => {
    // XamlUICommandPage.xaml.cs CustomXamlUICommand_ExecuteRequested.
    output.textContent = "You fired the custom command";
  };
  if (!command.accelerator) return;
  const onKeyDown = (event: KeyboardEvent) => {
    if (!matchesAccelerator(event, command.accelerator)) return;
    // The copied UIElement accelerator only runs while its target is in a live, visible tree.
    if (!button.isConnected || !button.getClientRects().length) return;
    event.preventDefault();
    command.execute();
  };
  document.addEventListener("keydown", onKeyDown);
  const observer = new MutationObserver(() => {
    if (button.isConnected) return;
    document.removeEventListener("keydown", onKeyDown);
    observer.disconnect();
  });
  observer.observe(document.body, { childList: true, subtree: true });
}
