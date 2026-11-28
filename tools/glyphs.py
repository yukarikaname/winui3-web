#!/usr/bin/env python3
"""Turn Segoe Fluent Icons glyphs into SVG paths.

WinUI draws its Symbol and FontIcon glyphs from Segoe Fluent Icons. The font is not
redistributable, but the gallery's own copy lives in the reference checkout, so the glyphs the
gallery names can be extracted for the demo:

    python3 tools/glyphs.py SegoeIcons.ttf demo/glyphs home=E80F design=EB3C

Each output is the glyph's outline in the font's em box, with the baseline at the font's
ascender and the y axis flipped for SVG. The fill is currentColor, as with the Fluent vectors.

Needs fonttools (python3 -m venv /tmp/ft && /tmp/ft/bin/pip install fonttools).
"""

import glob
import os
import re
import sys

def scan(paths):
    """Every Glyph="&#x....;" the given trees name."""
    found = set()
    for root in paths:
        for path in glob.glob(os.path.join(root, "**", "*.xaml"), recursive=True):
            text = open(path, encoding="utf-8", errors="replace").read()
            found.update(int(value, 16) for value in re.findall(r"&#x([0-9A-Fa-f]{4,5});", text))
    return sorted(found)


def main():
    if sys.argv[1] == "--scan":
        codepoints = scan(sys.argv[2:])
        print("\n".join("%04X" % codepoint for codepoint in codepoints))
        print("-- %d glyphs" % len(codepoints), file=sys.stderr)
        return

    from fontTools.pens.svgPathPen import SVGPathPen
    from fontTools.ttLib import TTFont

    font_path, outdir = sys.argv[1], sys.argv[2]
    font = TTFont(font_path)
    cmap = font.getBestCmap()
    glyphs = font.getGlyphSet()
    upm = font["head"].unitsPerEm
    ascent = font["hhea"].ascent

    os.makedirs(outdir, exist_ok=True)
    for pair in sys.argv[3:]:
        name, codepoint = pair.split("=")
        glyph_name = cmap[int(codepoint, 16)]
        pen = SVGPathPen(glyphs)
        glyphs[glyph_name].draw(pen)
        svg = (
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 %d %d" fill="currentColor">'
            '<g transform="translate(0,%d) scale(1,-1)"><path d="%s"/></g></svg>'
            % (upm, upm, ascent, pen.getCommands())
        )
        path = os.path.join(outdir, name + ".svg")
        with open(path, "w", encoding="utf-8") as out:
            out.write(svg + "\n")
        print("%s <- U+%s (%s)" % (path, codepoint.upper(), glyph_name))


if __name__ == "__main__":
    main()
