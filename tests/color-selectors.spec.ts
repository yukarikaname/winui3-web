import { test, expect } from "@playwright/test";

test("InlineColorPicker updates WCAG ratio and all three check states", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=AccessibilityColorContrast");
  const text = page.locator('[data-x-name="TextColorPicker"]');
  const background = page.locator('[data-x-name="BackgroundColorPicker"]');
  await expect(text).toBeVisible();
  await expect(background).toBeVisible();
  await expect(text.locator("winui-text-box input")).toHaveValue("#000000");
  await expect(background.locator("winui-text-box input")).toHaveValue("#FFFFFF");
  await expect(page.locator('[data-x-name="ContrastRatioPresenter"]')).toHaveText("21.00:1");
  await expect(page.locator('[data-x-name="NormalTextCheckResult"]')).toHaveText("Pass");

  await text.locator("winui-text-box input").fill("#FF0000");
  await expect(text).toHaveAttribute("data-color", "#FFFF0000");
  await expect(text.locator("winui-split-button span").first()).toHaveCSS(
    "background-color",
    "rgb(255, 0, 0)",
  );
  await expect(page.locator('[data-x-name="ContrastRatioPresenter"]')).toHaveText("4.00:1");
  await expect(page.locator('[data-x-name="NormalTextCheckResult"]')).toHaveText("Fail");
  await expect(page.locator('[data-x-name="LargeTextCheckResult"]')).toHaveText("Pass");
  await expect(page.locator('[data-x-name="ComponentsCheckResult"]')).toHaveText("Pass");
  await expect(page.locator('[data-x-name="NormalTextCheckEllipse"]')).toHaveCSS(
    "background-color",
    "rgb(139, 0, 0)",
  );
  await expect(page.locator('.sample-frame [data-type="InlineColorPicker"]')).toHaveCount(0);
});

test("ColorSelector opens its flyout and applies the picked color", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=AppWindowTitleBar");
  const selector = page.locator('[data-x-name="Background"]');
  await expect(selector).toBeVisible();
  await expect(selector.locator("span").first()).toHaveCSS(
    "background-color",
    "rgb(242, 246, 250)",
  );
  await selector.locator(".secondary").click();
  const picker = page.locator("body > winui-flyout:not([hidden]) winui-color-picker");
  await expect(picker).toHaveCount(1);
  await picker.locator("input.hex").fill("#112233");
  await picker.locator("input.hex").press("Enter");
  await expect(selector).toHaveAttribute("data-color", "#FF112233");
  await expect(selector.locator("span").first()).toHaveCSS("background-color", "rgb(17, 34, 51)");
  await expect(page.locator('.sample-frame [data-type="ColorSelector"]')).toHaveCount(0);
});
