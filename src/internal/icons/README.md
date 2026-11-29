# icons

The library's glyphs are **Segoe Fluent Icons**, the font WinUI draws its chrome from, so the
names in the table are the font's own: `Home`, `ChevronDown`, `Cancel`.

`tools/segoe-icons.py` compiles the glyphs the controls use from the generated `iconset`
folder into `../icons.generated.ts` as one name -> outline table; no per-icon SVG lives in
the tree. The one local vector, `github.svg`, is this repository's own drawing.

The outlines are Microsoft's and not MIT; see the repository's `NOTICE.md`. Regenerate the
set from a licensed font with `tools/iconset.py`, then run the compiler again.
