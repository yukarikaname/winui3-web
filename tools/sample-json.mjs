/*
 * Turn the gallery's compiled XBF pages into JSON the demo can render.
 *
 * The sample pages live in XAML, but the app ships them compiled; openwasdk's xbf
 * crate already dumps that to a typed node tree. This script prunes the dump to
 * what rendering needs and writes one file per sample page, so the item pages show
 * the real sample content instead of a hand-copied approximation.
 *
 * The dump carries structure but not the connection table, so x:Bind expressions
 * and event names are lost there. They are language-level data in the page's .xaml,
 * which the optional fourth argument points at; each element's bindings are merged
 * back onto the node under "b".
 *
 * Usage: node tools/sample-json.mjs <gallery-out-dir> <dump-binary> <demo-public-dir> [xaml-dir]
 */

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";

const [outDir, dump, publicDir, xamlDir] = process.argv.slice(2);
if (!outDir || !dump || !publicDir) {
  console.error("usage: sample-json.mjs <gallery-out-dir> <dump-binary> <public-dir> [xaml-dir]");
  process.exit(2);
}

/* Property names carry their owner: "FrameworkElement_Margin" and
 * "using:WinUIGallery.Controls.ControlExample.Example" both end at the part we use. */
const shortName = (name) =>
  name
    .slice(name.lastIndexOf(".") + 1)
    .replace(/^x:/, "")
    .replace(/^\w+_(?=[A-Z])/, "");

/* Values keep just enough structure to be read back: an enum is not a float, a
 * thickness is not an array and a GridLength keeps its unit (auto/pixel/star). */
function value(entry) {
  const { kind } = entry;
  if (kind === "element") return node(entry.value);
  if (kind === "elements") return entry.value.map(node);
  if (kind === "enum") return { e: entry.value };
  if (kind === "thickness") return { m: entry.value };
  if (kind === "grid-length") return { g: [entry.unit, entry.value] };
  if (kind === "static-resource" || kind === "theme-resource") return { r: entry.key };
  return entry.value;
}

/* x:Bind and its siblings are markup extensions: a path, then named arguments. */
function binding(text) {
  const body = text
    .trim()
    .replace(/^\{(?:x:)?Bind\s+/, "")
    .replace(/\}$/, "");
  const parts = [];
  let depth = 0;
  let current = "";
  for (const char of body) {
    if (char === "{") depth += 1;
    if (char === "}") depth -= 1;
    if (char === "," && depth === 0) {
      parts.push(current.trim());
      current = "";
    } else {
      current += char;
    }
  }
  parts.push(current.trim());

  const result = { path: parts.shift() ?? "", mode: "OneWay" };
  for (const part of parts) {
    const [key, arg] = part.split("=").map((piece) => piece.trim());
    if (key === "Mode") result.mode = arg;
    if (key === "Converter") result.converter = true;
  }
  return result;
}

/* The page's XAML: element name -> { attribute: binding }. Only a tag scanner is
 * needed; the tree itself comes from the dump. */
function bindingsOf(file) {
  const text = readFileSync(file, "utf8");
  const byName = new Map();
  let index = 0;
  while ((index = text.indexOf("<", index)) !== -1) {
    if (text.startsWith("<!--", index)) {
      index = text.indexOf("-->", index) + 3;
      continue;
    }
    if (text.startsWith("<?", index)) {
      index = text.indexOf("?>", index) + 2;
      continue;
    }
    let end = index + 1;
    let quote = "";
    for (; end < text.length; end += 1) {
      const char = text[end];
      if (quote) {
        if (char === quote) quote = "";
      } else if (char === '"' || char === "'") {
        quote = char;
      } else if (char === ">") {
        break;
      }
    }
    const tag = text.slice(index + 1, end);
    index = end + 1;
    if (tag.startsWith("/") || tag.startsWith("!")) continue;

    const attributes = {};
    const scanner = /([\w:.-]+)\s*=\s*"([^"]*)"/g;
    let match;
    while ((match = scanner.exec(tag))) attributes[match[1]] = match[2];

    const name = attributes["x:Name"];
    if (!name) continue;
    const bindings = {};
    for (const [attribute, raw] of Object.entries(attributes)) {
      if (!/^\{(?:x:)?Bind\s/.test(raw.trim())) continue;
      bindings[shortName(attribute)] = binding(raw);
    }
    if (Object.keys(bindings).length) byName.set(name, bindings);
  }
  return byName;
}

function node(source) {
  const p = {};
  let name;
  for (const prop of source.properties ?? []) {
    if (prop.name === "x:Name") {
      name = prop.value.value;
      continue;
    }
    const key = shortName(prop.name);
    if (key === "ConnectionId" || key === "Substitutions") continue;
    p[key] = value(prop.value);
  }
  return { t: shortName(source.type), p, c: (source.children ?? []).map(node), n: name };
}

/* Attaches the bindings the XAML declares to the elements that carry the name. */
function annotate(tree, bindings) {
  if (!bindings) return;
  const walk = (current) => {
    if (current.n && bindings.has(current.n)) current.b = bindings.get(current.n);
    for (const child of current.c) walk(child);
    for (const entry of Object.values(current.p)) {
      if (Array.isArray(entry)) {
        for (const item of entry) if (item && item.t) walk(item);
      } else if (entry && entry.t) {
        walk(entry);
      }
    }
  };
  tree.roots.forEach(walk);
}

const samples = join(publicDir, "samples");
mkdirSync(samples, { recursive: true });

let written = 0;
let bound = 0;
for (const folder of readdirSync(outDir)) {
  const dir = join(outDir, folder);
  if (!statSync(dir).isDirectory()) continue;
  const page = readdirSync(dir).find((file) => file.endsWith("Page.xbf"));
  if (!page) continue;

  const json = JSON.parse(execFileSync(dump, ["--json", join(dir, page)], { maxBuffer: 64 << 20 }));
  const tree = { roots: json.roots.map(node) };

  const source = xamlDir ? join(xamlDir, basename(folder), page.replace(/\.xbf$/, ".xaml")) : "";
  const bindings = source && existsSync(source) ? bindingsOf(source) : null;
  if (bindings) {
    annotate(tree, bindings);
    bound += bindings.size;
  }

  writeFileSync(join(samples, basename(folder) + ".json"), JSON.stringify(tree));
  written += 1;
}

console.log("sample pages written: " + written);
if (xamlDir) console.log("named bindings merged: " + bound);
