import { test, expect, type Page } from "@playwright/test";

async function open(page: Page) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=AutoSuggestBox");
  await page.waitForSelector(".sample-frame");
}

test("the basic example filters the cat breeds and echoes the choice", async ({ page }) => {
  await open(page);
  const combo = page.locator('[data-x-name="Control1"]');
  await combo.locator("input").fill("amer");
  await expect(combo.locator(".option")).toHaveCount(5);
  await expect(combo.locator(".option").first()).toHaveText("American Bobtail");
  await combo.locator(".option").first().click();
  await expect(page.locator('[data-x-name="SuggestionOutput"]')).toHaveText("American Bobtail");
  await combo.locator("input").fill("zzz");
  await expect(combo.locator(".option")).toHaveCount(1);
  await expect(combo.locator(".option").first()).toHaveText("No results found");
});

test("the searchbox example selects controls from the catalog", async ({ page }) => {
  await open(page);
  const combo = page.locator('[data-x-name="Control2"]');
  const details = page.locator('[data-x-name="ControlDetails"]');
  await expect(details).toBeHidden();
  await combo.locator("input").fill("date");
  await expect(combo.locator(".option").first()).toHaveText("DatePicker");
  await combo.locator(".option").first().click();
  /* SelectControl (:224-237): the panel shows with the image, title and subtitle. */
  await expect(details).toBeVisible();
  await expect(page.locator('[data-x-name="ControlTitle"]')).toHaveText("DatePicker");
  await expect(page.locator('[data-x-name="ControlSubtitle"]')).toContainText("pick a date");
  await expect(page.locator('[data-x-name="ControlImage"]')).toHaveAttribute(
    "src",
    /assets\/controls\/datepicker\.png/,
  );
  /* A submitted query without a click takes the first search result (:169-180). */
  await combo.locator("input").fill("pass");
  await combo.locator("input").press("Enter");
  await expect(page.locator('[data-x-name="ControlTitle"]')).toHaveText("PasswordBox");
});
