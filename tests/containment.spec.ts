import { test, expect, type Page } from "@playwright/test";

async function start(page: Page) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light");
  await page.waitForFunction(() => customElements.get("winui-tile") !== undefined);
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    const item = [...document.querySelectorAll("winui-navigation-item")].find(
      (node) => (node as HTMLElement & { value: string }).value === "all",
    ) as HTMLElement & { shadowRoot: ShadowRoot };
    item.shadowRoot.querySelector<HTMLButtonElement>("button")!.click();
  });
  await page.waitForSelector(".list .sample", { timeout: 15_000 });
  await page.waitForTimeout(300);
}

const violations = (page: Page) =>
  page.evaluate(() => {
    const active = document.querySelector(".page-view:not([hidden])") as HTMLElement;
    const out: Array<Record<string, unknown>> = [];
    const parts =
      "input, button, img, .root, .field, .actions, .buttons, .reveal, .spin, .leading, .query, .trailing";
    const walk = (root: ParentNode) => {
      for (const host of root.querySelectorAll<HTMLElement>("*")) {
        if (host.shadowRoot) walk(host.shadowRoot);
        if (!host.shadowRoot) continue;
        const bounds = host.getBoundingClientRect();
        if (bounds.width === 0 || bounds.height === 0) continue;
        for (const part of host.shadowRoot.querySelectorAll<HTMLElement>(parts)) {
          const style = getComputedStyle(part);
          if (style.position === "absolute" || style.position === "fixed") continue;
          if (style.visibility === "hidden" || style.display === "none") continue;
          const rect = part.getBoundingClientRect();
          if (rect.width === 0) continue;
          if (rect.right > bounds.right + 1 || rect.left < bounds.left - 1) {
            out.push({
              control: host.tagName,
              part: part.tagName + (part.className ? "." + part.className : ""),
              host: [Math.round(bounds.left), Math.round(bounds.right)],
              child: [Math.round(rect.left), Math.round(rect.right)],
              text: (active.querySelector("h1")?.textContent ?? "").slice(0, 40),
            });
          }
        }
      }
    };
    walk(active);
    return out.slice(0, 20);
  });

test("every item page keeps control parts inside their host", async ({ page }) => {
  test.setTimeout(240_000);
  await start(page);
  const total = await page.locator(".list .sample").count();
  const failures: Array<Record<string, unknown>> = [];
  for (let index = 0; index < total; index += 1) {
    await page.locator(".list .sample").nth(index).click({ force: true });
    await page.waitForTimeout(200);
    const found = await violations(page);
    failures.push(...found);
    await page.evaluate(() => {
      const bar = document.querySelector("winui-title-bar") as HTMLElement & {
        shadowRoot: ShadowRoot;
      };
      bar.shadowRoot.querySelector<HTMLElement>(".back")!.click();
    });
    await page.waitForTimeout(200);
  }
  expect(failures, JSON.stringify(failures.slice(0, 10), null, 1)).toEqual([]);
});

test("home and All cards keep their image and text inside the card", async ({ page }) => {
  for (const width of [600, 1200]) {
    await page.setViewportSize({ width: 1400, height: 900 });
    await page.goto("/index.html?w=" + width + "&h=800&theme=light");
    await page.waitForFunction(() => customElements.get("winui-tile") !== undefined);
    await page.waitForSelector(".sample");
    await page.waitForTimeout(500);
    const failures = await page.evaluate(() => {
      const out: Array<Record<string, unknown>> = [];
      for (const card of document.querySelectorAll(".sample")) {
        const bounds = card.getBoundingClientRect();
        for (const part of card.querySelectorAll("img, .text, strong, .text span")) {
          const rect = part.getBoundingClientRect();
          if (rect.width > 0 && (rect.right > bounds.right + 1 || rect.left < bounds.left - 1)) {
            out.push({
              part: part.tagName + "." + part.className,
              width,
              card: [Math.round(bounds.left), Math.round(bounds.right)],
              child: [Math.round(rect.left), Math.round(rect.right)],
            });
          }
        }
      }
      return out.slice(0, 10);
    });
    expect(failures, JSON.stringify(failures)).toEqual([]);
  }
});
