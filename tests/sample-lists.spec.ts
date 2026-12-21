import { test, expect, type Page } from "@playwright/test";

async function open(page: Page, name: string) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto(`/index.html?w=1200&h=800&theme=light&page=${name}`);
  await page.waitForSelector(".sample-frame");
}

test("the PullToRefresh page fills its two lists", async ({ page }) => {
  await open(page, "PullToRefresh");
  // The dump keeps only the basic list; the code-behind builds the second one
  // (PullToRefreshPage.xaml.cs:47-100), so it lives inside Ex2Grid's second row.
  const basic = page.locator('[data-x-name="lv"]');
  await expect(basic).toHaveCount(1);
  // PullToRefreshPage.xaml.cs:108-114 -- nine control names, then eight first names.
  await expect(basic.locator("winui-list-view-item")).toHaveCount(9, { timeout: 10_000 });
  await expect(basic.locator("winui-list-view-item").first()).toHaveText("AcrylicBrush");
  await expect(basic.locator("winui-list-view-item").last()).toHaveText("TreeView");
  const custom = page.locator('[data-x-name="Ex2Grid"] winui-list-view');
  await expect(custom).toHaveCount(1);
  await expect(custom.locator("winui-list-view-item")).toHaveCount(8);
  await expect(custom.locator("winui-list-view-item").first()).toHaveText("Mike");
  await expect(custom.locator("winui-list-view-item").last()).toHaveText("Lili");
});

test("the SwipeControl page fills its list", async ({ page }) => {
  await open(page, "SwipeControl");
  const items = page.locator('[data-x-name="lv"] winui-list-view-item');
  /* SwipeControlPage.xaml.cs:16-22 -- four "Swipe Item N" rows. Each row is a SwipeControl
     whose shadow tree also carries the action items, and toHaveText reads through shadow
     roots, so the row's own text is asserted on the TextBlock inside. */
  await expect(items).toHaveCount(4, { timeout: 10_000 });
  await expect(items.first().locator("winui-text-block")).toHaveText("Swipe Item 1");
  await expect(items.last().locator("winui-text-block")).toHaveText("Swipe Item 4");
});

test("the ThemeTransition page fills its two lists", async ({ page }) => {
  await open(page, "ThemeTransition");
  // ThemeTransitionPage.xaml.cs:20-28 and 48-57 -- ten add/remove rows, five content rows.
  const addRemove = page.locator('[data-x-name="AddRemoveListView"] winui-list-view-item');
  const content = page.locator('[data-x-name="ContentList"] winui-list-view-item');
  await expect(addRemove).toHaveCount(10, { timeout: 10_000 });
  await expect(addRemove.first()).toHaveText("Item 0");
  await expect(addRemove.last()).toHaveText("Item 9");
  await expect(content).toHaveCount(5);
  await expect(content.last()).toHaveText("Item 4");
});

test("the StandardUICommand page fills its list", async ({ page }) => {
  await open(page, "StandardUICommand");
  const items = page.locator('[data-x-name="ListViewRight"] winui-list-view-item');
  // StandardUICommandPage.xaml.cs:77-92 -- fifteen "List item N" rows.
  await expect(items).toHaveCount(15, { timeout: 10_000 });
  await expect(items.first()).toHaveText("List item 0");
  await expect(items.last()).toHaveText("List item 14");
});
