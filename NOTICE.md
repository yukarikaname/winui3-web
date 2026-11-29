# Third-party notice

## Segoe Fluent Icons

The SVG outlines under `iconset`, and the compiled table in
`src/internal/icons.generated.ts` that the library's controls draw from, are glyphs from
**Segoe Fluent Icons**, Copyright © Microsoft Corporation. They are **not** covered by this
repository's MIT licence; Microsoft's font licence governs them.

Microsoft distributes the font at <https://aka.ms/SegoeFluentIcons>. They are included
so the library and the gallery demo draw the same icons as the Windows app; regenerate the
set with `tools/iconset.py` and `tools/segoe-icons.py` (see `docs/iconset.md`).
The npm package ships both `iconset/` and the compiled table, and its bundle starts with a
banner naming this file. Review Microsoft's font licence before redistributing the glyphs;
if your use cannot rely on it, build the set from your own licensed copy and publish
without `iconset/`.

`src/internal/icons/github.svg` is this repository's own drawing and stays MIT.
