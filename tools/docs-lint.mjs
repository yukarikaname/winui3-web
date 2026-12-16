import { readFileSync } from "node:fs";

const manifest = JSON.parse(
  readFileSync(new URL("../custom-elements.json", import.meta.url), "utf8"),
);
const elements = manifest.modules.flatMap((module) =>
  (module.declarations ?? [])
    .filter((declaration) => declaration.tagName)
    .map((declaration) => ({ ...declaration, module: module.path })),
);
const missing = elements.filter((element) => !element.description?.trim());

if (missing.length) {
  for (const element of missing) {
    console.error(`${element.module}: ${element.tagName} has no API description`);
  }
  process.exitCode = 1;
} else {
  console.log(`docs: ${elements.length} custom elements have API descriptions`);
}
