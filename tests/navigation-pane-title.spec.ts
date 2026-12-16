import { test, expect } from "@playwright/test";

test("PaneTitle renders in the pane and follows paneText", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=NavigationView");
  const title = page.locator(".sample-frame .pane-title");
  await expect(title).toHaveCount(1);
  await expect(title).toHaveText("Pane Title");
  await expect(title).toBeVisible();
  expect(await title.evaluate((el) => el.getBoundingClientRect().height)).toBe(40);
  expect(await title.evaluate((el) => getComputedStyle(el).fontWeight)).toBe("600");
  expect(await title.evaluate((el) => getComputedStyle(el).marginInlineStart)).toBe("16px");
  await expect(page.locator('.sample-frame [data-type="Binding"]')).toHaveCount(0);

  await page.evaluate(() => {
    for (const el of document.querySelectorAll(".sample-frame winui-text-box") as any) {
      if (el.value === "Pane Title") el.id = "pane-title-input";
    }
  });
  const input = page.locator("#pane-title-input input");
  await input.fill("Navigation");
  await expect(title).toHaveText("Navigation");
  await input.fill("");
  await expect(page.locator(".sample-frame .pane-title")).toHaveCount(0);
});
