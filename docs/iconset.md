# Segoe Fluent Icons as a web icon set

WinUI draws `FontIcon` and `SymbolIcon` from Segoe Fluent Icons. `tools/iconset.py` turns
that font into a Material-style set for the web: one SVG per glyph plus a manifest with the
official name and code point.

```
python3 tools/iconset.py path/to/SegoeIcons.ttf iconset
# 1906 icons -> iconset
```

```
iconset/manifest.json   [{ "code": "E700", "name": "GlobalNavButton", "file": "svg/uE700.svg" }]
iconset/svg/uE700.svg   the outline in the font's 2048-unit em box, fill="currentColor"
```

## Licence

Segoe Fluent Icons is Microsoft's font, not an MIT asset, so the outlines are not covered by
this repository's MIT licence. The full set lives in `iconset` behind
`NOTICE.md`, which records the origin and the font licence; regenerating it uses the
generator and the name table (`tools/seg-names.json`). Microsoft publishes the font at
<https://aka.ms/SegoeFluentIcons>.

The library's controls draw the same font: `tools/segoe-icons.py` compiles the glyphs they
use from this set into `src/internal/icons.generated.ts`, keyed by the font's names. The demo uses extracted
glyphs only where the difference is visible (the navigation pane, in `demo/glyphs`).

## Names

1457 of the 1906 glyphs have a name from Microsoft's documentation; the rest fall back to
`uE700`-style names. `--names names.json` overrides the table with your own mapping.

## Using it

```
python3 tools/iconset.py path/to/SegoeIcons.ttf iconset
```

```html
<winui-icon name="GlobalNavButton" set="iconset" size="16"></winui-icon>
```

`winui-icon` loads `manifest.json` under `set` once, caches the glyph files, and inlines the
one whose `name` or `code` matches. It has no second icon set to fall back to: the Fluent
vectors are a different drawing language, and mixing them would show two styles in one
control. Without a set, or when a name is missing from it, the element draws nothing.
`iconset` is gitignored.
