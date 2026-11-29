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

test("interactive elements have names and no positive tab order", async ({ page }) => {
  const results = await page.evaluate(async (tags) => {
    const out: Array<Record<string, unknown>> = [];
    const label = (element: Element) => {
      const aria = element.getAttribute("aria-label")?.trim();
      if (aria) return aria;
      const by = element.getAttribute("aria-labelledby");
      if (by) {
        const text = by
          .split(/\s+/)
          .map((id) => document.getElementById(id)?.textContent ?? "")
          .join(" ")
          .trim();
        if (text) return text;
      }
      const title = element.getAttribute("title")?.trim();
      if (title) return title;
      const alt = element.getAttribute("alt")?.trim();
      if (alt) return alt;
      return (element.textContent ?? "").trim();
    };
    const focusable = (element: Element) =>
      /^(BUTTON|A|INPUT|SELECT|TEXTAREA)$/.test(element.tagName) ||
      element.hasAttribute("tabindex");
    const walk = (root: ParentNode, tag: string) => {
      for (const element of root.querySelectorAll("*")) {
        if (!focusable(element)) continue;
        if (element.getAttribute("aria-hidden") === "true") continue;
        if (element.hasAttribute("disabled")) continue;
        const tabindex = Number(element.getAttribute("tabindex") ?? "0");
        if (tabindex > 0) out.push({ tag, element: element.tagName, reason: "positive-tabindex" });
        if (!label(element))
          out.push({ tag, element: element.tagName + "." + element.className, reason: "no-name" });
        if ((element as HTMLElement).shadowRoot) walk((element as HTMLElement).shadowRoot!, tag);
      }
    };
    for (const tag of tags) {
      const host = document.createElement(tag);
      host.id = "probe";
      host.textContent = "Sample";
      document.body.replaceChildren(host);
      await customElements.whenDefined(tag);
      await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
      walk(host.shadowRoot ?? host, tag);
      walk(host, tag);
    }
    return out;
  }, tags);
  expect(results, JSON.stringify(results.slice(0, 8), null, 1)).toEqual([]);
});
