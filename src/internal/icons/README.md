# icons

The library's glyphs are **Segoe Fluent Icons**, and the table is keyed by **WinUI's own
names**: every member of the `Symbol` enum (`Clock`, `Favorite`, `Find`, `Setting`, `Share`
and the rest) plus the FontIcon glyphs that have no Symbol (`Color`, `CheckMark`,
`ChromeClose`, `ChevronDown`).

`tools/segoe-icons.py` parses the enum from Microsoft.UI.Xaml's IDL and compiles the outlines
from the generated `iconset` into `../icons.generated.ts`; nothing is mapped by hand, and no
per-icon SVG lives in the tree. The one local vector, `github.svg`, is this repository's own
drawing.

The outlines are Microsoft's and not MIT; see the repository's `NOTICE.md`. Regenerate the
set from a licensed font with `tools/iconset.py`, then run the compiler again.
