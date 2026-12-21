import { test, expect, type Page } from "@playwright/test";

async function open(page: Page) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=Templates");
  await page.waitForSelector(".sample-frame");
}

test("the code-built template draws the star beside each option", async ({ page }) => {
  await open(page);
  const combo = page.locator('winui-combo-box[item-template="CodeTemplate"]').first();
  await combo.locator('button[role="combobox"]').click();
  const rows = combo.locator(".option");
  await expect(rows).toHaveCount(3);
  await expect(rows.first().locator(".template-star svg")).toHaveCount(1);
  await expect(rows.first()).toContainText("Option 1");
});

test("the ItemsPanel list wraps, and the radios swap panel and code", async ({ page }) => {
  await open(page);
  const list = page.locator('[data-x-name="MyListView"]');
  await expect(list).toHaveAttribute("items-panel", "wrap");
  const items = list.locator("winui-list-view-item");
  await expect(items).toHaveCount(20);
  await expect(items.first()).toHaveText("Item 01");
  await expect(items.last()).toHaveText("Item 20");
  /* WrapGrid flows the rows side by side; the second item shares the first item's line. */
  const wrap = await page.evaluate(() => {
    const boxes = [...document.querySelectorAll('[data-x-name="MyListView"] winui-list-view-item')]
      .slice(0, 2)
      .map((item) => item.getBoundingClientRect().top);
    return Math.abs(boxes[0] - boxes[1]) < 2;
  });
  expect(wrap).toBe(true);

  await page.locator('winui-radio-button[data-tag="StackPanel"]').click();
  await expect(list).toHaveAttribute("items-panel", "vertical");
  const stacked = await page.evaluate(() => {
    const boxes = [...document.querySelectorAll('[data-x-name="MyListView"] winui-list-view-item')]
      .slice(0, 2)
      .map((item) => item.getBoundingClientRect().top);
    return boxes[1] > boxes[0];
  });
  expect(stacked).toBe(true);
  /* The radios swap the code panel to the gallery's own snippets (TemplatesPage.xaml.cs:40,44). */
  const pre = page.locator('[data-x-name="Example3"] pre');
  await expect(pre).toContainText("<StackPanel");
  await page.locator('winui-radio-button[data-tag="WrapGrid"]').click();
  await expect(list).toHaveAttribute("items-panel", "wrap");
  await expect(pre).toContainText("<WrapGrid");
});
