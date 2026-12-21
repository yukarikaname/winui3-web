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

test("the browser runs the cross-fade animation", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.addInitScript(() => {
    // Keep the real API; only count the calls.
    const original = (document as any).startViewTransition;
    (window as any).__vt = 0;
    (document as any).startViewTransition = function (this: Document, ...args: unknown[]) {
      (window as any).__vt += 1;
      return original.apply(this, args);
    };
  });
  await page.goto("/index.html?w=1200&h=800&theme=light");
  await page.waitForFunction(() => customElements.get("winui-tile") !== undefined);
  const supported = await page.evaluate(
    () =>
      typeof (document as unknown as { startViewTransition?: unknown }).startViewTransition ===
      "function",
  );
  test.skip(!supported, "this engine has no View Transitions");
  await page.evaluate(async () => {
    const { setGalleryTheme } = await import("/demo/theme.ts");
    setGalleryTheme("Dark");
  });
  // The cross-fade snapshots the old frame, so the attribute lands on the update callback.
  await page.waitForFunction(() => document.documentElement.dataset.theme === "dark");
  expect(await page.evaluate(() => (window as any).__vt)).toBe(1);
  /* The snapshot that carries the cross-fade trails the attribute by a frame or
     three, so on a loaded runner a single read can land before the pseudo-element
     animations exist; waiting for them is the assertion, not a race to read. */
  await expect
    .poll(() =>
      page.evaluate(() =>
        document
          .getAnimations({ subtree: true })
          .some((animation) =>
            (animation.effect as KeyframeEffect | null)?.pseudoElement?.startsWith(
              "::view-transition",
            ),
          ),
      ),
    )
    .toBe(true);
});
