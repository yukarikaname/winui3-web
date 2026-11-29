import { test, expect, type Page } from "@playwright/test";

async function load(page: Page) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light");
  await page.waitForSelector(".sample");
}

test("the hero loads eagerly and its cards defer their images", async ({ page }) => {
  await load(page);
  const state = await page.evaluate(() => {
    const hero = document.querySelector(".hero-media img") as HTMLImageElement;
    const cards = [...document.querySelectorAll(".samples .sample img")] as HTMLImageElement[];
    return {
      hero: {
        priority: hero.getAttribute("fetchpriority"),
        decoding: hero.getAttribute("decoding"),
      },
      lazy: cards.every((image) => image.getAttribute("loading") === "lazy"),
      async: cards.every((image) => image.getAttribute("decoding") === "async"),
      cards: cards.length,
    };
  });
  expect(state.hero).toEqual({ priority: "high", decoding: "async" });
  // Below-the-fold sample cards must not compete with the first paint.
  expect(state.cards).toBeGreaterThan(0);
  expect(state.lazy).toBe(true);
  expect(state.async).toBe(true);
});

test("the catalogue is preloaded with the document", async ({ page }) => {
  await load(page);
  const preload = await page.evaluate(() => {
    const link = document.querySelector(
      'link[rel="preload"][as="fetch"]',
    ) as HTMLLinkElement | null;
    return link?.getAttribute("href") ?? null;
  });
  // Vite resolves the document-relative href against the demo base.
  expect(preload).toMatch(/\/controls\.json$/);
});

test("All-page sample images load lazily as well", async ({ page }) => {
  await load(page);
  await page.evaluate(() => {
    const item = [...document.querySelectorAll("winui-navigation-item")].find(
      (node) => (node as HTMLElement & { value: string }).value === "all",
    ) as HTMLElement & { shadowRoot: ShadowRoot };
    item.shadowRoot.querySelector<HTMLButtonElement>("button")!.click();
  });
  await page.waitForSelector(".list .sample img");
  const lazy = await page.evaluate(() =>
    [...document.querySelectorAll(".list .sample img")].every(
      (image) => image.getAttribute("loading") === "lazy",
    ),
  );
  expect(lazy).toBe(true);
});
