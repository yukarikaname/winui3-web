# Segoe Fluent Icons as a web icon set

WinUI draws `FontIcon` and `SymbolIcon` from Segoe Fluent Icons. `tools/iconset.py` turns
that font into a web icon set: one SVG per glyph plus a manifest with the font's name and
code point.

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
this repository's MIT licence. The generated set is committed under `iconset` beside
`NOTICE.md`, which records the origin and the font licence. Microsoft publishes the font at
<https://aka.ms/SegoeFluentIcons>.

## The library's table

The controls do not ship the set; they ship the glyphs they use.
`tools/segoe-icons.py` reads the framework's Symbol switch
(`dxaml/xcp/core/core/elements/icon.cpp`), which maps each `Symbol` value to the exact glyph
XAML draws, so `Icon="Clock"`, `Symbol="Favorite"`, `Find`, `Setting`, `Share` all resolve to
WinUI's own drawings (for example Favorite is the star at E734, not the enum value E113).
FontIcon-only glyphs (`Color`, `CheckMark`, `ChromeClose`, `ChevronDown`) have no Symbol
member and are listed in the tool's `EXTRA` table with their font codepoints.

```
python3 tools/segoe-icons.py --write-symbols   # tools/symbols.json, the switch map
python3 tools/segoe-icons.py                  # src/internal/icons.generated.ts
```

## Names

1457 of the 1906 glyphs have a name from Microsoft's documentation; the rest fall back to
`uE700`-style names. `--names names.json` overrides the table with your own mapping, and a
`tools/seg-names.json` file is used automatically when it exists.

## Using it

```html
<winui-icon name="GlobalNavButton" set="iconset" size="16"></winui-icon>
```

`winui-icon` loads `manifest.json` under `set` once, caches the glyph files, and inlines the
one whose `name` or `code` matches. Without a set it draws the library's compiled table, so
`<winui-icon name="Clock">` works like `<md-icon>`; a set covers the glyphs the table does
not carry.
