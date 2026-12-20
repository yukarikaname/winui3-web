import { test, expect } from "@playwright/test";

test("the FlipView page's bound example carries the catalogue items", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=FlipView");
  // FlipViewPage.xaml.cs:19-25 binds the first three control groups -- 15 items; the
  // declared-image examples keep their five pages each.
  const flips = page.locator(".sample-frame winui-flip-view");
  await expect(flips).toHaveCount(3);
  const bound = flips.nth(1);
  const items = bound.locator("winui-flip-view-item");
  await expect(items).toHaveCount(15, { timeout: 10_000 });
  // The ItemTemplate pairs a 36px illustration with the title band.
  await expect(bound.locator("img").first()).toHaveAttribute("src", /\/assets\/controls\//);
  await expect(bound.locator("winui-text-block").first()).toHaveText("Resources");
});
