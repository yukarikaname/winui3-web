import { color, frame, str, type XbfNode } from "./xaml/node.js";
import { iconMarkup, iconNameForGlyph } from "../src/internal/icons.js";

function pickerFlyout(value: string) {
  const flyout = document.createElement("winui-flyout");
  flyout.hidden = true;
  const picker = document.createElement("winui-color-picker");
  picker.setAttribute("color", value);
  flyout.append(picker);
  return { flyout, picker };
}

function splitWithPreview(value: string, preview: HTMLElement) {
  const button = document.createElement("winui-split-button");
  button.append(preview);
  const { flyout, picker } = pickerFlyout(value);
  (button as HTMLElement & { flyout: HTMLElement }).flyout = flyout;
  button.dataset.color = value;
  return { button, picker };
}

/** Gallery ColorSelector: the 64x32 current-color swatch and its ColorPicker flyout. */
export function renderColorSelector(node: XbfNode): HTMLElement {
  const value = str(node, "Color") || "#00000000";
  const preview = document.createElement("span");
  preview.style.cssText =
    "display:inline-block;width:64px;height:32px;margin:-11px -6px;border-radius:4px 0 0 4px";
  preview.style.background = color(value);
  const { button, picker } = splitWithPreview(value, preview);
  button.className = "x-color-selector";
  button.setAttribute("aria-label", str(node, "Name"));
  picker.addEventListener("color-change", (event) => {
    const value = (event as CustomEvent<string>).detail;
    preview.style.background = color(value);
    button.dataset.color = value;
    button.dispatchEvent(
      new CustomEvent("color-change", { detail: value, bubbles: true, composed: true }),
    );
  });
  frame(node, button);
  return button;
}

/** Gallery InlineColorPicker: header, 40px swatch, hex field and ColorPicker flyout. */
export function renderInlineColorPicker(node: XbfNode): HTMLElement {
  const root = document.createElement("div");
  root.className = "x-inline-color-picker";
  root.style.display = "grid";
  root.style.gridTemplateColumns = "auto minmax(0, 1fr)";
  root.style.columnGap = "2px";
  root.style.margin = "12px 12px 0 12px";
  const value = str(node, "Color") || "#FFFFFFFF";
  root.dataset.color = value;

  const header = document.createElement("winui-text-block");
  header.setAttribute("size", "body-strong");
  header.textContent = str(node, "Header");
  header.style.gridColumn = "1 / span 2";
  header.style.marginBottom = "12px";

  const preview = document.createElement("span");
  preview.style.cssText = "display:inline-block;width:40px;min-height:30px";
  preview.style.background = color(value);
  const { button, picker } = splitWithPreview(value, preview);
  button.setAttribute("aria-label", str(node, "Header"));
  const hex = document.createElement("winui-text-box");
  hex.setAttribute("value", value.replace(/^#FF/, "#"));
  hex.style.minWidth = "120px";
  hex.style.marginInlineStart = "4px";
  root.append(header, button, hex);
  const update = (next: string, fromPicker: boolean) => {
    root.dataset.color = next;
    preview.style.background = color(next);
    if (!fromPicker) button.dataset.color = next;
    else button.dataset.color = next;
    root.dispatchEvent(
      new CustomEvent("color-change", { detail: next, bubbles: true, composed: true }),
    );
  };
  picker.addEventListener("color-change", (event) => {
    const next = (event as CustomEvent<string>).detail;
    (hex as HTMLElement & { value: string }).value = next.replace(/^#FF/, "#");
    update(next, true);
  });
  hex.addEventListener("input", (event) => {
    const text = (event.target as HTMLElement & { value: string }).value.trim();
    if (!/^#?[0-9a-fA-F]{6}$/.test(text)) return;
    const next = "#FF" + text.replace("#", "").toUpperCase();
    (hex as HTMLElement & { value: string }).value = next.replace(/^#FF/, "#");
    update(next, false);
  });
  frame(node, root);
  return root;
}

function luminance(value: string) {
  const hex = value.replace("#", "").slice(-6);
  const channels = [0, 2, 4].map((offset) => parseInt(hex.slice(offset, offset + 2), 16) / 255);
  const linear = channels.map((channel) =>
    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2];
}

/** AccessibilityColorContrastPage.xaml.cs RecalculateContrastRatio and SetCheckState. */
export function bindColorContrast(names: Map<string, HTMLElement>) {
  const text = names.get("TextColorPicker");
  const background = names.get("BackgroundColorPicker");
  const output = names.get("ContrastRatioPresenter");
  if (!text || !background || !output) return;
  const update = () => {
    const first = luminance(text.dataset.color || "#FF000000");
    const second = luminance(background.dataset.color || "#FFFFFFFF");
    const ratio = (Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05);
    output.textContent = ratio.toFixed(2) + ":1";
    for (const [name, threshold] of [
      ["NormalTextCheck", 4.5],
      ["LargeTextCheck", 3],
      ["ComponentsCheck", 3],
    ] as const) {
      const passed = ratio >= threshold;
      const ellipse = names.get(name + "Ellipse");
      if (ellipse) ellipse.style.background = passed ? "darkgreen" : "darkred";
      const icon = names.get(name + "Icon");
      /* The check/cancel marks draw from the committed icon set's outlines like every
         other glyph -- writing the font character back would blank them off Windows. */
      if (icon) icon.innerHTML = iconMarkup(iconNameForGlyph(passed ? "\uE73E" : "\uE711"));
      const result = names.get(name + "Result");
      if (result) result.textContent = passed ? "Pass" : "Fail";
    }
  };
  text.addEventListener("color-change", update);
  background.addEventListener("color-change", update);
  update();
}
