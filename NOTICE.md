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

## Lottie

`lottie-web` is Copyright (c) 2015 Bodymovin and is used under the MIT licence.
The Gallery's `LottieLogo1.json` is the Bodymovin original verified against Microsoft's
generated `LottieLogo1.cs`; `tools/lottie-logo.mjs` records its pinned source and checks
the canvas, duration and every generated shape-layer name before publishing it.

## Gallery sample media

The photographs and drawings under `demo/public/Assets` -- `grapes.jpg`,
`CoffeeCup.png`, the `LandscapeImage*.jpg` set, `Slices*.png`, `MapExample.png`,
`MirrorPCConsent.svg` and the rest -- are copied from the WinUI Gallery,
Copyright (c) Microsoft Corporation, used under its MIT licence. They stand in
for the gallery's own `Assets/SampleMedia` files so the demo pages show the
same pictures the Windows app does.
