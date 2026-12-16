import { test, expect } from "@playwright/test";

test("the Gallery maps NavigationViewItemHeader into the pane header", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=NavigationView");
  const header = page
    .locator(".sample-frame winui-navigation-header")
    .filter({ hasText: "Actions" });
  await expect(header).toHaveCount(1);
  await expect(header).toBeVisible();
  await expect(page.locator('.sample-frame [data-type="NavigationViewItemHeader"]')).toHaveCount(0);
  await expect(header).toHaveAttribute("pane-open", "");
  expect(await header.locator(".inner").evaluate((el) => el.getBoundingClientRect().height)).toBe(
    40,
  );
  expect(await header.locator(".text").evaluate((el) => getComputedStyle(el).fontWeight)).toBe(
    "600",
  );

  await header.evaluate(async (el) => {
    const nav = el.closest("winui-navigation-view") as any;
    nav.open = false;
    await nav.updateComplete;
  });
  await expect(header).not.toHaveAttribute("pane-open", "");
  expect(await header.locator(".inner").evaluate((el) => el.getBoundingClientRect().height)).toBe(
    0,
  );

  await header.evaluate(async (el) => {
    const nav = el.closest("winui-navigation-view") as any;
    nav.open = true;
    await nav.updateComplete;
  });
  await expect(header).toHaveAttribute("pane-open", "");
  expect(await header.locator(".inner").evaluate((el) => el.getBoundingClientRect().height)).toBe(
    40,
  );
});
