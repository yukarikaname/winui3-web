import { defineConfig } from "vite";

// A library build: one ES module per import graph, Lit kept external so a page that already
// has it does not get a second copy.
export default defineConfig({
  // public/ belongs to the demo (gallery data), so the library package ships none of it.
  publicDir: false,
  build: {
    target: "es2022",
    lib: {
      entry: "src/index.ts",
      formats: ["es"],
      fileName: "winui3-web-components",
    },
    rollupOptions: {
      external: ["lit", /^lit\//],
      output: {
        // The code is MIT, but the compiled table inside this bundle is Segoe Fluent Icons:
        // every distributed copy has to say so (see NOTICE.md).
        banner:
          "/*! winui3-web-components | code MIT (LICENSE) | Segoe Fluent Icons glyphs © Microsoft Corporation, not MIT (NOTICE.md) */",
      },
    },
  },
});
