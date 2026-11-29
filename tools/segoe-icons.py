#!/usr/bin/env python3
"""Compile the Segoe Fluent Icons glyphs into one table keyed by WinUI's own icon names.

WinUI's XAML API names glyphs through the Symbol enum (`Icon="Clock"`, `Symbol="Favorite"`)
and through FontIcon glyphs elsewhere. The library should answer to those names, so this
reads the Symbol enum from the Microsoft.UI.Xaml IDL and the outlines from the generated
iconset, then writes one name -> glyph table.

The outlines are Microsoft's, not MIT; see NOTICE.md. Run after regenerating iconset:

    python3 tools/iconset.py SegoeIcons.ttf iconset
    python3 tools/segoe-icons.py [path/to/microsoft.ui.xaml.controls.controls2.idl]
"""

import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SYMBOL_IDL = os.path.join(
    ROOT, '..', 'microsoft-ui-xaml', 'dxaml', 'xcp', 'dxaml', 'idl', 'winrt',
    'controls', 'microsoft.ui.xaml.controls.controls2.idl',
)
# The framework's Symbol -> glyph switch; this is the drawing XAML actually shows.
SYMBOL_CPP = os.path.join(
    ROOT, '..', 'microsoft-ui-xaml', 'dxaml', 'xcp', 'core', 'core', 'elements', 'icon.cpp',
)
# The parsed enum, so the table can be rebuilt (and CI-checked) without the WinUI checkout.
SYMBOL_JSON = os.path.join(ROOT, 'tools', 'symbols.json')

# Glyphs the library draws that are not Symbol names, with their font codepoints.
EXTRA = {
    'CheckMark': 'E73E',
    'ChevronDown': 'E70D',
    'ChevronLeft': 'E76B',
    'ChevronRight': 'E76C',
    'ChevronUp': 'E70E',
    'ChromeClose': 'E8BB',
    'ChromeMaximize': 'E922',
    'ChromeMinimize': 'E921',
    'Code': 'E943',
    'Color': 'E790',
    'Completed': 'E930',
    'DashKey': 'E9AE',
    'Design': 'EB3C',
    'EaseOfAccess': 'E776',
    'ErrorBadge': 'EA39',
    'FavoriteStar': 'E734',
    'FavoriteStarFill': 'E735',
    'FolderOpen': 'E838',
    'GlobalNavButton': 'E700',
    'Info': 'E946',
    'Light': 'E793',
    'Lightbulb': 'EA80',
    'MusicNote': 'EC4F',
    'NavigationStyle': 'F594',
    'RedEye': 'E7B3',
    'Warning': 'E7BA',
}

# The GitHub mark is not in the font; it is this repository's own drawing.
LOCAL = {'GitHub': 'github'}

VIEW_BOX = re.compile(r'viewBox="([^"]+)"')


def read(path):
    with open(path, encoding='utf-8') as handle:
        svg = handle.read()
    view_box = VIEW_BOX.search(svg)
    start = svg.find('>') + 1
    end = svg.rfind('</svg>')
    if not view_box or start <= 0 or end < start:
        raise SystemExit(f'{path}: expected an svg with a viewBox')
    return view_box.group(1), svg[start:end].strip()


def parse_symbols(path):
    """The Symbol enum: explicit values, then implicit ones counting up."""
    with open(path, encoding='utf-8') as handle:
        lines = handle.read().splitlines()
    start = next(i for i, line in enumerate(lines) if 'enum Symbol' in line)
    names = {}
    value = None
    for line in lines[start + 1:]:
        if '}' in line:
            break
        match = re.match(r'\s*(\w+)\s*(?:=\s*(\d+))?,', line)
        if not match:
            continue
        name = match.group(1)
        if match.group(2):
            value = int(match.group(2))
        elif value is not None:
            value += 1
        if value is not None:
            names[name] = value
    return names


def parse_icon_switch(path):
    """The Symbol name each enum value is converted to, from the framework's switch."""
    pattern = re.compile(
        r'case 0x([0-9A-Fa-f]+): return static_cast<WCHAR>\(0x([0-9A-Fa-f]+)\); // (\w+)'
    )
    with open(path, encoding='utf-8') as handle:
        return {name: int(glyph, 16) for _, glyph, name in pattern.findall(handle.read())}


def symbols(args):
    """Symbol name -> glyph codepoint, from icon.cpp, its committed JSON, or the IDL."""
    if args and args[0] == '--write-symbols':
        parsed = parse_icon_switch(SYMBOL_CPP) if os.path.exists(SYMBOL_CPP) else {}
        if not parsed:
            raise SystemExit(f'{SYMBOL_CPP} is missing; pass the icon.cpp path')
        with open(SYMBOL_JSON, 'w', encoding='utf-8') as handle:
            json.dump(parsed, handle, indent=2, sort_keys=True, ensure_ascii=False)
            handle.write('\n')
        print(f'icons: {len(parsed)} Symbol names -> {os.path.relpath(SYMBOL_JSON, ROOT)}')
        return parsed
    if os.path.exists(SYMBOL_CPP):
        return parse_icon_switch(SYMBOL_CPP)
    if os.path.exists(SYMBOL_JSON):
        with open(SYMBOL_JSON, encoding='utf-8') as handle:
            return json.load(handle)
    return parse_symbols(SYMBOL_IDL)


def main():
    args = sys.argv[1:]
    iconset = os.path.join(ROOT, 'iconset')
    with open(os.path.join(iconset, 'manifest.json'), encoding='utf-8') as handle:
        manifest = json.load(handle)
    by_code = {entry['code']: entry for entry in manifest}
    by_name = {entry['name']: entry for entry in manifest}

    entries = []
    skipped = []
    for name, code in symbols(args).items():
        entry = by_code.get(f'{code:04X}')
        if not entry:
            # icon.cpp also maps a few codepoints the font does not draw; leave them out.
            skipped.append(name)
            continue
        view_box, body = read(os.path.join(iconset, entry['file']))
        entries.append(
            f'  {json.dumps(name)}: {{ code: {json.dumps(entry["code"])}, '
            f'viewBox: {json.dumps(view_box)}, body: {json.dumps(body)} }},'
        )
    for name, code in EXTRA.items():
        entry = by_code.get(code)
        if not entry:
            raise SystemExit(f'iconset has no glyph {code} for {name}')
        view_box, body = read(os.path.join(iconset, entry['file']))
        entries.append(
            f'  {json.dumps(name)}: {{ code: {json.dumps(code)}, '
            f'viewBox: {json.dumps(view_box)}, body: {json.dumps(body)} }},'
        )
    local_dir = os.path.join(ROOT, 'src', 'internal', 'icons')
    for name, file in LOCAL.items():
        view_box, body = read(os.path.join(local_dir, file + '.svg'))
        entries.append(
            f'  {json.dumps(name)}: {{ code: "", viewBox: {json.dumps(view_box)}, '
            f'body: {json.dumps(body)} }},'
        )

    out = os.path.join(ROOT, 'src', 'internal', 'icons.generated.ts')
    with open(out, 'w', encoding='utf-8') as handle:
        handle.write('// Generated by tools/segoe-icons.py from the Symbol enum and iconset/.\n')
        handle.write('// Microsoft owns the outlines; see NOTICE.md. Do not edit.\n\n')
        handle.write('export const iconPaths = {\n')
        handle.write('\n'.join(entries))
        handle.write('\n} as const;\n')
    if skipped:
        print(f'icons: no glyph in the set for {", ".join(skipped)}')
    print(f'icons: {len(entries)} glyphs -> {os.path.relpath(out, ROOT)}')


if __name__ == '__main__':
    main()
