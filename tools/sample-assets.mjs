/*
 * Copy the gallery's sample definitions and the media its samples use.
 *
 * SampleDefinition names a .txt under Samples/; the file carries the header text and
 * the XAML and C# the ControlExample shows. Images come from Assets/SampleMedia and the
 * design guidance ThemeDictionaries in Assets/Design.
 *
 * Usage: node tools/sample-assets.mjs <gallery-out-dir> <public-dir>
 */

import { copyFileSync, mkdirSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";

const [outDir, publicDir] = process.argv.slice(2);

/* Every .txt under the samples tree, keeping its folder so SampleDefinition resolves. */
function copyText(dir) {
  let count = 0;
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      count += copyText(path);
    } else if (entry.endsWith(".txt")) {
      const target = join(publicDir, "Samples", relative(outDir, path));
      mkdirSync(dirname(target), { recursive: true });
      copyFileSync(path, target);
      count += 1;
    }
  }
  return count;
}

const text = copyText(outDir);
console.log("sample definitions: " + text);

/* The images the compiled pages name, under Assets/SampleMedia. */
const media = new Set();
for (const file of readdirSync(join(publicDir, "samples"))) {
  const text = readFileSync(join(publicDir, "samples", file), "utf8");
  for (const match of text.matchAll(/"\/Assets\/SampleMedia\/([^"]+)"/g)) media.add(match[1]);
}
const local = [...media].filter((name) => !name.startsWith("http"));
console.log("sample media referenced: " + local.length);
for (const name of local) {
  const source = join(outDir, "..", "Assets", "SampleMedia", name);
  const target = join(publicDir, "Assets", "SampleMedia", name);
  mkdirSync(dirname(target), { recursive: true });
  copyFileSync(source, target);
}
console.log("sample media copied: " + local.length);

/* HeaderImage ThemeDictionaries keep their exact light/dark design illustrations. */
const design = join(outDir, "..", "Assets", "Design");
if (statSync(design, { throwIfNoEntry: false })?.isDirectory()) {
  let count = 0;
  for (const entry of readdirSync(design)) {
    if (!entry.endsWith(".png")) continue;
    const target = join(publicDir, "Assets", "Design", entry);
    mkdirSync(dirname(target), { recursive: true });
    copyFileSync(join(design, entry), target);
    count += 1;
  }
  console.log("design images copied: " + count);
}
