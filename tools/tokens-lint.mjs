/*
 * Check the design tokens against the components that use them.
 *
 * A --winui-* variable that a component reads but the generated styles never declare is a
 * typo that fails silently (the fallback wins), so it fails here. A declared token that no
 * component reads is reported too, but only as a warning: the palette carries more than the
 * current control set needs.
 *
 * Component-local variables (--text-size, --pips-size, ...) are declared and read inside the
 * same shadow root, so they are out of scope.
 *
 * Usage: node tools/tokens-lint.mjs
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const styles = ["src/tokens.css", "src/motion-tokens.css", "src/materials.css"];

const defined = new Set();
for (const file of styles) {
  const text = readFileSync(join(root, file), "utf8");
  for (const match of text.matchAll(/(--[\w-]+)\s*:/g)) defined.add(match[1]);
}

/* Public knobs a component reads with a fallback, so a host can theme one instance without
   restating the palette. They are deliberately absent from the generated styles. */
const hooks = new Set([
  "--winui-expander-header",
  "--winui-expander-content",
  "--winui-flip-button",
  "--winui-selection",
  /* The calendar date picker's flyout rounds the calendar it houses to OverlayCornerRadius 8
     (CalendarDatePicker_themeresources.xaml:203); the inline calendar keeps the style's
     ControlCornerRadius 4 (CalendarView_themeresources.xaml:319). */
  "--winui-calendar-corner-radius",
]);

const used = new Map();
function walk(directory) {
  for (const entry of readdirSync(directory)) {
    const path = join(directory, entry);
    if (statSync(path).isDirectory()) {
      walk(path);
    } else if (path.endsWith(".ts") || path.endsWith(".css")) {
      const text = readFileSync(path, "utf8");
      for (const match of text.matchAll(/var\((--[\w-]+)/g)) {
        used.set(match[1], (used.get(match[1]) ?? 0) + 1);
      }
    }
  }
}
walk(join(root, "src"));

/* motion.ts builds these names from the duration and easing the caller asks for. */
const dynamic = (name) => /^--winui-(duration|ease)-/.test(name);

const missing = [...used.keys()]
  .filter((name) => name.startsWith("--winui-") && !defined.has(name) && !hooks.has(name))
  .sort();
const unused = [...defined].filter((name) => !used.has(name) && !dynamic(name)).sort();

if (unused.length) {
  console.log("unused tokens (" + unused.length + "): " + unused.join(", "));
}
if (missing.length) {
  console.error("undefined tokens (" + missing.length + "): " + missing.join(", "));
  process.exit(1);
}
console.log("tokens: " + used.size + " winui variables used, all defined");
