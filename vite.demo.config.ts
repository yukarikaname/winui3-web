import { cpSync } from "node:fs";
import { defineConfig } from "vite";

/**
 * The published demo is the gallery itself. index.html is the gallery page (it imports the
 * code and styles under demo/), and public/ carries the catalogue, the sample trees and the
 * sample media beside it. DEMO_BASE lets GitHub Pages serve a project site from /<repo>/;
 * without it the build assumes the site root (local preview).
 */
/* The icon set is part of the library, not the demo's public folder; Vite serves it from
   the project root in dev, and the build copies it beside the page. */
const copyIconSet = {
  name: "copy-iconset",
  closeBundle() {
    cpSync("iconset", "dist-demo/iconset", { recursive: true });
  },
};

export default defineConfig({
  base: process.env.DEMO_BASE ?? "/",
  plugins: [copyIconSet],
  publicDir: "demo/public",
  build: {
    target: "es2022",
    outDir: "dist-demo",
    emptyOutDir: true,
    rollupOptions: {
      // Every component registers itself when its module runs, but package.json marks only
      // material.ts as side-effectful so a library consumer can import one name from the
      // barrel. The demo wants all of them registered, so its build keeps every side effect.
      treeshake: false,
    },
  },
});
