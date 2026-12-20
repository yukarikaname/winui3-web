// ColorPickerPage.xaml paints the preview Rectangle's Fill from colorPicker.Color, but that
// binding sits on an unnamed SolidColorBrush and the dump's connection table only records
// named elements, so the link is made here instead: the picker's color-change drives the named
// rectangle, starting from the picker's own color.
import { color } from "./xaml/node.js";

export function bindColorPickerSample(names: Map<string, HTMLElement>) {
  const picker = names.get("colorPicker");
  const rect = names.get("previewRect");
  if (!picker || !rect) return;
  const apply = (event: Event) => {
    const detail = (event as CustomEvent<string>).detail;
    if (detail) rect.style.background = color(String(detail));
  };
  rect.style.background = color(String((picker as HTMLElement & { color?: string }).color ?? ""));
  picker.addEventListener("color-change", apply);
}
