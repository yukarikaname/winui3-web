# Development

The gallery and the library build from the same sources; the demo config only changes the
entry and copies the icon set beside the page.

```sh
npm install
npm run dev          # the gallery at http://127.0.0.1:5173 (Vite, demo config)
npm run build        # the library: dist/ plus type declarations
npm run build:demo   # the published gallery in dist-demo/
npm test             # Playwright: metrics, behaviour, motion, gallery
npm run typecheck
npm run lint:tokens  # every --winui-* used is defined
npm run lint:engines # portable selectors only
npm run manifest     # custom-elements.json, sorted for a stable diff
npm run check:icons  # the compiled icon table is current
npm run format       # prettier over the tree
```

`docs/generation.md` lists what is generated from Microsoft's sources and what a component
generator can still take over. Generators live in `tools/`: `tokens.py`, `metrics.py`,
`motion.py`, `controls.py`, `samples.py`, `sample-json.mjs`, `sample-assets.mjs`,
`symbols.py`, `segoe-icons.py`, `iconset.py`, `composition.py`, `glyphs.py`, `status.py`,
`ledger.py`.

The demo server is expected to stay up while tests run; Playwright reuses
`http://127.0.0.1:5173` rather than starting its own.
