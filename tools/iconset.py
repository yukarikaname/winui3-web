#!/usr/bin/env python3
"""Turn a Segoe Fluent Icons font into a web icon set, locally.

WinUI's glyphs come from Segoe Fluent Icons. The font is not redistributable, so the
extracted set cannot be committed or published under this repository's MIT licence. What is
published is this generator: point it at a font you are licensed to use and it writes the
whole set -- one SVG per icon plus a manifest -- for your own build.

    python3 tools/iconset.py SegoeIcons.ttf iconset

Output (gitignored):

    iconset/manifest.json   [{ "code": "E80F", "name": "uE80F", "file": "svg/uE80F.svg" }]
    iconset/svg/uE80F.svg   the glyph outline in the font's em box

Names: the font's glyph names are mostly "uniE80F"; where the font carries a real name
("Home", "Setting") it is used. Add your own table with --names names.json mapping
codepoints to names, e.g. from Microsoft's Segoe icon documentation.

Needs fonttools (python3 -m venv /tmp/ft && /tmp/ft/bin/pip install fonttools).
"""

import json
import os
import re
import sys

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont

ICON_RANGES = ((0xE000, 0xF8FF), (0xF0000, 0xFFFFD))


def icon_codepoints(cmap):
    for codepoint in sorted(cmap):
        if any(start <= codepoint <= end for start, end in ICON_RANGES):
            yield codepoint


def main():
    font_path, outdir = sys.argv[1], sys.argv[2]
    names = {}
    default = os.path.join(os.path.dirname(__file__), "seg-names.json")
    if os.path.exists(default):
        with open(default, encoding="utf-8") as source:
            names = {int(key, 16): value for key, value in json.load(source).items()}
    if "--names" in sys.argv:
        with open(sys.argv[sys.argv.index("--names") + 1], encoding="utf-8") as source:
            names = {int(key, 16): value for key, value in json.load(source).items()}

    font = TTFont(font_path)
    cmap = font.getBestCmap()
    glyphs = font.getGlyphSet()
    upm = font["head"].unitsPerEm
    ascent = font["hhea"].ascent
    svg_dir = os.path.join(outdir, "svg")
    os.makedirs(svg_dir, exist_ok=True)

    manifest = []
    for codepoint in icon_codepoints(cmap):
        glyph_name = cmap[codepoint]
        pen = SVGPathPen(glyphs)
        glyphs[glyph_name].draw(pen)
        commands = pen.getCommands()
        if not commands:
            continue
        code = "%04X" % codepoint
        name = names.get(codepoint)
        if not name:
            name = glyph_name if not re.match(r"^(uni[0-9A-F]+|glyph[0-9]+)$", glyph_name) else "u" + code
        svg = (
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" fill="currentColor">'
            '<g transform="translate(0,%d) scale(1,-1)"><path d="%s"/></g></svg>'
            % (upm, upm, ascent, commands)
        )
        file = "svg/u%s.svg" % code
        with open(os.path.join(outdir, file), "w", encoding="utf-8") as out:
            out.write(svg + "\n")
        manifest.append({"code": code, "name": name, "file": file})

    with open(os.path.join(outdir, "manifest.json"), "w", encoding="utf-8") as out:
        json.dump(manifest, out, indent=1)
        out.write("\n")
    print("%d icons -> %s" % (len(manifest), outdir))


if __name__ == "__main__":
    main()
