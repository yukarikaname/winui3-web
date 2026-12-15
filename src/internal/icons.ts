/**
 * The icons WinUI uses for the controls this library ships.
 *
 * The names are WinUI's own: every `Symbol` member (`Icon="Clock"`, `Symbol="Favorite"`)
 * maps automatically to the glyph the framework draws, taken from its Symbol switch in
 * `icon.cpp`, with the outlines from the generated `iconset`. Glyphs that are only drawn as
 * FontIcons (`Color`, `ChromeClose`, `CheckMark`) keep the font's name.
 * Both `iconMarkup` and `<winui-icon>` read the table by name. The outlines are Microsoft's,
 * not MIT; see NOTICE.md.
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
    '" width="1em" height="1em" fill="currentColor">' +
    icon.body +
    "</svg>"
  );
}

/** Resolve a FontIcon glyph to the generated icon's name, or accept an existing name. */
export function iconNameForGlyph(glyph: string): string {
  if (!glyph) return "";
  const code = glyph.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0");
  const entry = Object.entries(iconPaths).find(([, icon]) => icon.code === code);
  return entry?.[0] ?? glyph;
}
