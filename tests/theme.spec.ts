import { test, expect } from "@playwright/test";

test("the theme switch uses the compositor cross-fade", async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).__transitions = 0;
    (document as any).startViewTransition = (callback: () => void) => {
      (window as any).__transitions += 1;
      callback();
      return { finished: Promise.resolve() };
    };
  });
  await page.goto("/index.html?w=1200&h=800&theme=light");
  await page.waitForFunction(() => customElements.get("winui-tile") !== undefined);
  await page.evaluate(() => {
    const item = [...document.querySelectorAll("winui-navigation-item")].find(
      (node) => (node as HTMLElement & { value: string }).value === "all",
    ) as HTMLElement & { shadowRoot: ShadowRoot };
    item.shadowRoot.querySelector<HTMLButtonElement>("button")!.click();
  });
  await page.waitForSelector(".list .sample");
  await page.locator(".list .sample").first().click();
  await page.waitForTimeout(300);
  await page.locator(".item-actions-right winui-button").first().click();
  const result = await page.evaluate(() => ({
    theme: document.documentElement.dataset.theme,
    transitions: (window as any).__transitions,
  }));
  expect(result.theme).toBe("dark");
  // ThemeHelper only swaps RequestedTheme; the fade belongs to the window compositor.
  expect(result.transitions).toBe(1);
});

test("reduced motion switches the theme without the fade", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    (window as any).__transitions = 0;
    (document as any).startViewTransition = (callback: () => void) => {
      (window as any).__transitions += 1;
      callback();
      return { finished: Promise.resolve() };
    };
  });
  await page.goto("/index.html?w=1200&h=800&theme=light");
  await page.waitForFunction(() => customElements.get("winui-tile") !== undefined);
  await page.evaluate(async () => {
    const { setGalleryTheme } = await import("/demo/theme.ts");
    setGalleryTheme("Dark");
  });
  const result = await page.evaluate(() => ({
    theme: document.documentElement.dataset.theme,
    transitions: (window as any).__transitions,
  }));
  expect(result.theme).toBe("dark");
  expect(result.transitions).toBe(0);
});
