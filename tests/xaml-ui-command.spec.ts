import { test, expect } from "@playwright/test";

async function open(page: import("@playwright/test").Page) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=XamlUICommand");
  const button = page.locator(".sample-frame winui-app-bar-button").first();
  await expect(button).toBeVisible();
  return button;
}

test("AppBarButton inherits the XamlUICommand presentation properties", async ({ page }) => {
  const button = await open(page);
  await expect(button).toHaveAttribute("label", "Custom XamlUICommand");
  await expect(button).toHaveAttribute("title", "This is a custom command");
  await expect(button).toHaveAttribute("aria-description", "This is a custom command");
  await expect(button).toHaveAttribute("aria-keyshortcuts", "Control+D");
  await expect(button.locator(".label")).toHaveText("Custom XamlUICommand");
  await expect(button.locator(".glyph")).toBeVisible();
  expect(await button.locator(".glyph").textContent()).toHaveLength(1);
  expect(
    await button.locator(".glyph").evaluate((el) => getComputedStyle(el).fontFamily),
  ).toContain("Segoe");
  await expect(page.locator('.sample-frame [data-type="XamlUICommand"]')).toHaveCount(0);
  await expect(page.locator('.sample-frame [data-type="SymbolIconSource"]')).toHaveCount(0);
});

test("clicking raises ExecuteRequested and writes the Gallery output", async ({ page }) => {
  const button = await open(page);
  const output = page.locator(".sample-frame winui-text-block").filter({
    hasText: "You fired the custom command",
  });
  await expect(output).toHaveCount(0);
  await button.locator("button").click();
  await expect(output).toHaveCount(1);
  await expect(output).toHaveAttribute("aria-live", "polite");
});

test("Ctrl+D invokes the same command only while the target is visible", async ({ page }) => {
  const button = await open(page);
  const output = page.locator(".sample-frame winui-text-block").last();
  await page.keyboard.press("Control+d");
  await expect(output).toHaveText("You fired the custom command");

  await output.evaluate((el) => (el.textContent = ""));
  await button.evaluate((el) => (el.hidden = true));
  await page.keyboard.press("Control+d");
  await expect(output).toHaveText("");

  await button.evaluate((el) => (el.hidden = false));
  await expect(button).toBeVisible();
  await page.keyboard.press("Control+d");
  await expect(output).toHaveText("You fired the custom command");
});
