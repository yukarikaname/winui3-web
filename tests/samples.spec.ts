import { test, expect } from "@playwright/test";

/** The selector bar sample keeps its items in the Items collection, not as children. */
test("the selector bar sample renders its items with icons and a first selection", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=SelectorBar");
  await page.waitForSelector(".sample-frame");
  const bars = page.locator(".page-view:not([hidden]) winui-selector-bar");
  await expect(bars).toHaveCount(3);
  await expect(bars.nth(0).locator("winui-selector-bar-item")).toHaveCount(3);
  await expect(bars.nth(1).locator("winui-selector-bar-item")).toHaveCount(5);
  await expect(bars.nth(2).locator("winui-selector-bar-item")).toHaveCount(3);
  await expect(bars.nth(0).locator("winui-selector-bar-item").nth(1)).toHaveAttribute(
    "icon",
    "share",
  );
  const geom = await bars.nth(0).evaluate((bar) => {
    const items = [...bar.querySelectorAll("winui-selector-bar-item")] as Array<
      HTMLElement & { shadowRoot: ShadowRoot; selected: boolean }
    >;
    const first = items[0].shadowRoot.querySelector("button")!.getBoundingClientRect();
    return {
      width: Math.round(first.width),
      selected: items.map((item) => item.hasAttribute("selected")),
    };
  });
  expect(geom.width).toBeGreaterThan(100);
  expect(geom.selected).toEqual([true, false, false]);

  await bars.nth(0).locator("winui-selector-bar-item").nth(1).locator("button").click();
  const after = await bars
    .nth(0)
    .evaluate((bar) =>
      [...bar.querySelectorAll("winui-selector-bar-item")].map((item) =>
        item.hasAttribute("selected"),
      ),
    );
  expect(after).toEqual([false, true, false]);
});
