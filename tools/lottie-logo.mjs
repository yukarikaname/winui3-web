/*
 * Fetch the Bodymovin original of the Gallery's generated LottieLogo1.cs.
 * The generated Composition class is the compatibility check: canvas, duration and every
 * shape-layer name must match before the JSON is accepted for lottie-web.
 *
 * Usage: node tools/lottie-logo.mjs <LottieLogo1.cs> <output.json>
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const url =
  "https://raw.githubusercontent.com/xvrh/lottie-flutter/d42f6b4b680837ffce50f163b16c3e470b358779/example/assets/LottieLogo1.json";
const [generated, output] = process.argv.slice(2);
if (!generated || !output) {
  console.error("usage: lottie-logo.mjs <LottieLogo1.cs> <output.json>");
  process.exit(2);
}

const [source, response] = await Promise.all([readFile(generated, "utf8"), fetch(url)]);
if (!response.ok) throw new Error(`LottieLogo1.json: HTTP ${response.status}`);
const text = await response.text();
const data = JSON.parse(text);
const ticks = Number(source.match(/c_durationTicks = (\d+)/)?.[1]);
const size = source.match(/IAnimatedVisual\.Size => new Vector2\((\d+), (\d+)\)/);
const shapeNames = [
  ...new Set([...source.matchAll(/\/\/ Layer \(Shape\): ([^\r\n]+)/g)].map((match) => match[1])),
];
const jsonNames = new Set(data.layers.map((layer) => layer.nm));
const durationTicks = Math.round(((data.op - data.ip) / data.fr) * 1000) * 10000;
const valid =
  size &&
  data.w === Number(size[1]) &&
  data.h === Number(size[2]) &&
  ticks === durationTicks &&
  shapeNames.every((name) => jsonNames.has(name));
if (!valid) {
  throw new Error("LottieLogo1.json does not match the Gallery's generated Composition source");
}
await mkdir(dirname(output), { recursive: true });
await writeFile(output, JSON.stringify(data) + "\n");
console.log(
  `LottieLogo1: ${data.w}x${data.h}, ${data.layers.length} layers, ${durationTicks / 10000}ms; ${shapeNames.length} generated shapes verified`,
);
