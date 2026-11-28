/*
 * Write custom-elements.json in an order that does not depend on the file system.
 *
 * The analyzer walks its globs as the OS returns them, so macOS and Linux produce the
 * same declarations in a different order and a drift check in CI fails for no reason.
 * This runs the analyzer, then sorts modules and their declaration/export lists by name
 * before writing, so the committed manifest is byte-identical everywhere.
 *
 * Usage: node tools/manifest.mjs
 */

import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const target = root + "custom-elements.json";

execFileSync("npx", ["cem", "analyze"], { cwd: root, stdio: "inherit" });

const manifest = JSON.parse(readFileSync(target, "utf8"));
const key = (item) => item.name ?? item.path ?? "";
const compare = (a, b) =>
  key(a).localeCompare(key(b)) || (a.kind ?? "").localeCompare(b.kind ?? "");

manifest.modules.sort(compare);
for (const module of manifest.modules) {
  module.declarations?.sort(compare);
  module.exports?.sort(compare);
}

writeFileSync(target, JSON.stringify(manifest, null, 2) + "\n");
