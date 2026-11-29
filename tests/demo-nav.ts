import type { Page } from "@playwright/test";

/**
 * Open the demo on the All page. Navigation changes are animated, so every step waits for
 * the page that should be on screen instead of a fixed delay; CI machines are slower and the
 * leaving page stays hidden mid-transition.
 */
export async function startAll(page: Page) {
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
  await page.locator(".list .sample").first().waitFor({ state: "visible", timeout: 15_000 });
}

/** Open the nth card and wait for its item page to replace the All list. */
export async function openCard(page: Page, index: number) {
  const card = page.locator(".list .sample").nth(index);
  await card.waitFor({ state: "visible", timeout: 20_000 });
  // The page entrance still moves the list, so a mouse click can land on a stale point and
  // leave the All page current; dispatch the card's own click instead.
  await card.evaluate((element) => (element as HTMLElement).click());
  await page.waitForFunction(
    () => {
      const view = document.querySelector(".page-view:not([hidden])");
      return view !== null && view.querySelector(".sample-frame") !== null;
    },
    undefined,
    { timeout: 20_000 },
  );
}

/** Use the title bar's back button and wait for the All list to be on screen again. */
export async function goBack(page: Page) {
  await page.evaluate(() => {
    const bar = document.querySelector("winui-title-bar") as HTMLElement & {
      shadowRoot: ShadowRoot;
    };
    bar.shadowRoot.querySelector<HTMLElement>(".back")!.click();
  });
  await page.locator(".list .sample").first().waitFor({ state: "visible", timeout: 20_000 });
}
