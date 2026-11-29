import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const manifest = JSON.parse(
  fs.readFileSync(fileURLToPath(new URL("../custom-elements.json", import.meta.url)), "utf8"),
) as { modules: Array<{ declarations?: Array<{ kind: string; tagName?: string }> }> };

const tags = manifest.modules
  .flatMap((module) => module.declarations ?? [])
  .filter((declaration) => declaration.kind === "custom-element" && declaration.tagName)
  .map((declaration) => declaration.tagName!)
  .sort();

async function mountAll(page: Page) {
  await page.goto("/tests/fixture.html");
  const results = await page.evaluate(async (tags) => {
    const out: Array<Record<string, unknown>> = [];
    for (const tag of tags) {
      const host = document.createElement(tag);
      host.id = "probe";
      host.textContent = "Sample";
      document.body.replaceChildren(host);
      await customElements.whenDefined(tag);
      await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
      const style = getComputedStyle(host);
      const rect = host.getBoundingClientRect();
      out.push({
        tag,
        theme: host.getAttribute("data-theme"),
        dir: host.getAttribute("dir"),
        scheme: style.colorScheme,
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        overflow: host.scrollWidth - host.clientWidth,
      });
    }
    return out;
  }, tags);
  return results;
}

test("every element carries the document theme and direction", async ({ page }) => {
  const results = await mountAll(page);
  const failures = results.filter(
    (item) => item.theme !== "light" || item.dir !== "ltr" || item.scheme !== "light dark",
  );
  expect(failures, JSON.stringify(failures.slice(0, 5), null, 1)).toEqual([]);
});

test("every element follows a theme change", async ({ page }) => {
  await mountAll(page);
  const failures = await page.evaluate(async (tags) => {
    document.documentElement.dataset.theme = "dark";
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
    const out: Array<Record<string, unknown>> = [];
    for (const tag of tags) {
      const host = document.createElement(tag);
      host.id = "probe";
      document.body.replaceChildren(host);
      await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
      if (host.getAttribute("data-theme") !== "dark") out.push({ tag });
    }
    return out;
  }, tags);
  expect(failures).toEqual([]);
});

test("no custom element is a zero-sized hole", async ({ page }) => {
  const hidden = new Set(["winui-popup", "winui-content-dialog", "winui-tooltip"]);
  const results = await mountAll(page);
  const failures = results.filter(
    (item) =>
      !hidden.has(String(item.tag)) && (Number(item.width) <= 0 || Number(item.height) <= 0),
  );
  expect(failures, JSON.stringify(failures.slice(0, 5), null, 1)).toEqual([]);
});
