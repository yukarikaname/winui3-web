/*
 * Reject CSS that only works in one engine.
 *
 * WebKit has no :host-context(), and Safari's automatic dark mode darkens a
 * surface that declares a single color-scheme. Both have already caused visual
 * regressions, so fail the build when they come back.
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const files = [];

function walk(directory) {
  for (const entry of readdirSync(directory)) {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) walk(path);
    else if (/\.(ts|css)$/.test(path)) files.push(path);
  }
}

walk(join(root, "src"));
walk(join(root, "demo"));

const failures = [];
for (const path of files) {
  const relative = path.slice(root.length);
  let text = readFileSync(path, "utf8");
  text = text.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  if (/:host-context\s*\(/.test(text)) {
    failures.push(relative + ": :host-context() is not in WebKit");
  }
  if (relative !== "src/tokens.css" && /color-scheme\s*:\s*(?:light|dark)\s*;/.test(text)) {
    failures.push(relative + ": declare color-scheme: light dark, not one scheme");
  }
  if (relative.endsWith(".generated.ts") && /prefers-color-scheme/.test(text)) {
    failures.push(relative + ": generated dark rules must select :host([data-theme])");
  }
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}
console.log("engines: " + files.length + " files use only portable selectors");
