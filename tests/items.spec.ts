import { test, expect, type Page } from "@playwright/test";

async function start(page: Page) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light");
  await page.waitForFunction(() => customElements.get("winui-tile") !== undefined);
  await page.waitForSelector("winui-navigation-item");
  await page.evaluate(() => {
    const item = [...document.querySelectorAll("winui-navigation-item")].find(
      (node) => (node as HTMLElement & { value: string }).value === "all",
    ) as HTMLElement & { shadowRoot: ShadowRoot };
    item.shadowRoot.querySelector<HTMLButtonElement>("button")!.click();
  });
  await page.waitForSelector(".list .sample", { timeout: 15_000 });
  await page.waitForTimeout(300);
}

const measure = (page: Page) =>
  page.evaluate(() => {
    const win = document.querySelector(".window") as HTMLElement;
    const main = document.querySelector("main.page") as HTMLElement;
    const active = document.querySelector(".page-view:not([hidden])") as HTMLElement;
    const wr = win.getBoundingClientRect();
    const mr = main.getBoundingClientRect();
    return {
      title: active?.querySelector("h1")?.textContent ?? "",
      winRight: Math.round(wr.right),
      mainRight: Math.round(mr.right),
      documentScroll: document.documentElement.scrollWidth,
      viewport: window.innerWidth,
      mainOverflow: main.scrollWidth - main.clientWidth,
      mainOverflowX: getComputedStyle(main).overflowX,
      pageOverflow: active ? active.scrollWidth - active.clientWidth : 0,
      pageOverflowX: active ? getComputedStyle(active).overflowX : "visible",
      badHosts: (() => {
        const out: Array<Record<string, unknown>> = [];
        const tags =
          /^(WINUI-TEXT-BOX|WINUI-PASSWORD-BOX|WINUI-AUTO-SUGGEST-BOX|WINUI-NUMBER-BOX)$/;
        const walk = (root: ParentNode) => {
          for (const element of root.querySelectorAll<HTMLElement>("*")) {
            if (element.shadowRoot) walk(element.shadowRoot);
            if (!tags.test(element.tagName) || !element.shadowRoot) continue;
            const host = element.getBoundingClientRect();
            for (const part of element.shadowRoot.querySelectorAll<HTMLElement>(
              "input, .root, .field, .buttons",
            )) {
              const rect = part.getBoundingClientRect();
              if (rect.width > 0 && (rect.right > host.right + 1 || rect.left < host.left - 1)) {
                out.push({ tag: element.tagName, part: part.className || part.tagName });
              }
            }
          }
        };
        walk(active);
        return out.slice(0, 5);
      })(),
      badImages: (() => {
        const out: Array<Record<string, unknown>> = [];
        for (const image of active.querySelectorAll("img")) {
          const parent = image.parentElement;
          if (!parent) continue;
          const rect = image.getBoundingClientRect();
          const bounds = parent.getBoundingClientRect();
          if (rect.width > 0 && (rect.right > bounds.right + 1 || rect.left < bounds.left - 1)) {
            out.push({ src: image.getAttribute("src"), parent: parent.className });
          }
        }
        return out.slice(0, 5);
      })(),
      badFields: (() => {
        const out: Array<Record<string, unknown>> = [];
        const tags =
          /^(WINUI-TEXT-BOX|WINUI-PASSWORD-BOX|WINUI-AUTO-SUGGEST-BOX|WINUI-NUMBER-BOX)$/;
        const walk = (root: ParentNode) => {
          for (const element of root.querySelectorAll<HTMLElement>("*")) {
            if (element.shadowRoot) walk(element.shadowRoot);
            if (!tags.test(element.tagName)) continue;
            const frame = element.shadowRoot?.querySelector(".root, .field") as HTMLElement | null;
            if (!frame) continue;
            const bounds = frame.getBoundingClientRect();
            for (const part of element.shadowRoot!.querySelectorAll<HTMLElement>(
              "input, .leading, .query, .reveal",
            )) {
              const rect = part.getBoundingClientRect();
              if (
                rect.width > 0 &&
                (rect.right > bounds.right + 1 || rect.left < bounds.left - 1)
              ) {
                out.push({
                  tag: element.tagName,
                  part: part.tagName + "." + part.className,
                  field: [Math.round(bounds.left), Math.round(bounds.right)],
                  child: [Math.round(rect.left), Math.round(rect.right)],
                });
              }
            }
          }
        };
        walk(active);
        return out.slice(0, 5);
      })(),
    };
  });

test("every All-page item fits the content column", async ({ page }) => {
  test.setTimeout(180_000);
  await start(page);
  const total = await page.locator(".list .sample").count();
  expect(total).toBeGreaterThan(50);
  const failures: Array<Record<string, unknown>> = [];
  for (let index = 0; index < total; index += 1) {
    await page.locator(".list .sample").nth(index).click({ force: true });
    await page.waitForTimeout(250);
    const value = await measure(page);
    if (
      value.mainRight > value.winRight + 1 ||
      value.documentScroll > value.viewport ||
      (value.mainOverflow > 1 && !["hidden", "clip"].includes(String(value.mainOverflowX))) ||
      (value.pageOverflow > 1 && !["hidden", "clip"].includes(String(value.pageOverflowX))) ||
      (Array.isArray(value.badFields) && value.badFields.length > 0) ||
      (Array.isArray(value.badImages) && value.badImages.length > 0) ||
      (Array.isArray(value.badHosts) && value.badHosts.length > 0)
    ) {
      failures.push({ index, ...value });
    }
    await page.evaluate(() => {
      const bar = document.querySelector("winui-title-bar") as HTMLElement & {
        shadowRoot: ShadowRoot;
      };
      bar.shadowRoot.querySelector<HTMLElement>(".back")!.click();
    });
    await page.waitForTimeout(250);
  }
  expect(failures, JSON.stringify(failures.slice(0, 8), null, 1)).toEqual([]);
});
