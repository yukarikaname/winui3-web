/** Generate custom-elements.json for editor and documentation tooling. */
export default {
  globs: ["src/**/*.ts"],
  exclude: ["src/**/*.test.ts", "src/**/*.generated.ts"],
  litelement: true,
  outdir: ".",
};
