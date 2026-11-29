/**
 * The icons WinUI uses for the controls this library ships.
 *
 * The vectors are Fluent System Icons (MIT), compiled into `iconPaths` by
 * `tools/fluent-icons.py`: the set WinUI's Segoe Fluent Icons glyphs match, and the font
 * itself is not redistributable. Every control looks a glyph up by name; `iconMarkup` returns
 * one inline SVG, tinted with `currentColor` like WinUI tints a FontIcon.
 */
import { iconPaths } from "./icons.generated.js";

export { iconPaths };

export type IconName = keyof typeof iconPaths;

/** The whole table as inline SVG, keyed by name. */
export const icons = Object.fromEntries(
  (Object.keys(iconPaths) as IconName[]).map((name) => [name, iconMarkup(name)]),
) as Record<IconName, string>;

export function iconMarkup(name: string): string {
  const icon = iconPaths[name as IconName];
  if (!icon) return "";
  // 1em keeps a glyph tied to its control's font-size; the source FontIcons size the same way.
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="' +
    icon.viewBox +
    '" width="1em" height="1em"><path fill="currentColor" d="' +
    icon.d +
    '"/></svg>'
  );
}
