import { test, expect } from "@playwright/test";

test("the BreadcrumbBar page fills its bars and a click trims like the code-behind", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=BreadcrumbBar");
  const first = page.locator('[data-x-name="BreadcrumbBar1"]');
  const second = page.locator('[data-x-name="BreadcrumbBar2"]');
  // FoldersString fills the first bar; the Folder collection fills the second through the
  // page's ItemTemplate, which renders each folder's name.
  await expect(first.locator("winui-breadcrumb-bar-item")).toHaveCount(8);
  await expect(first).toContainText("Northwind");
  await expect(second.locator("winui-breadcrumb-bar-item")).toHaveCount(4);

  // BreadcrumbBar2_ItemClicked: clicking Folder1 removes everything after it.
  await second.locator("winui-breadcrumb-bar-item").nth(1).locator("button").click();
  await expect(second.locator("winui-breadcrumb-bar-item")).toHaveCount(2);
  await expect(second).toContainText("Folder1");
  await expect(second).not.toContainText("Folder2");

  // ResetSampleBtn restores the collection.
  await page.locator('[data-x-name="ResetSampleBtn"]').click();
  await expect(second.locator("winui-breadcrumb-bar-item")).toHaveCount(4);
});
