import { test, expect, type Page } from "@playwright/test";

/* TabViewPage.xaml.cs wires the add button (CreateNewTab appends "Document N" with
   SamplePage1/2/3 content, :51-85) and the close request (the tab is removed,
   :56-59). The dump carries the tab views and events only; the binder does the rest.
   IsClosable defaults to true (TabView.idl:217), so the TabView4 tabs -- which the
   XAML leaves at the default -- carry close buttons; the TabView3 tabs set it false. */

async function open(page: Page) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=TabView");
  await page.waitForSelector(".sample-frame");
}

test("the add button appends Document tabs with rotating sample content", async ({ page }) => {
  await open(page);
  const tabView1 = page.locator('[data-x-name="TabView1"]');
  const items = tabView1.locator(":scope > winui-tab-view-item");
  await expect(items).toHaveCount(0);

  await tabView1.locator("button.add-button").click();
  await expect(items).toHaveCount(1);
  await expect(items.first()).toHaveAttribute("heading", "Document 0");
  /* The Document symbol, the icon CreateNewTab sets (E8A5 through the symbols table). */
  await expect
    .poll(() => items.first().evaluate((el) => el.getAttribute("icon")?.codePointAt(0)))
    .toBe(0xe8a5);

  await tabView1.locator("button.add-button").click();
  await expect(items).toHaveCount(2);
  await expect(items.nth(1)).toHaveAttribute("heading", "Document 1");

  /* The content rotates through SamplePage1/2/3 inside each tab. */
  await expect(items.first().locator("winui-text-block").first()).toBeAttached();
});

test("the close button removes a closable tab", async ({ page }) => {
  await open(page);
  const tabView4 = page.locator('[data-x-name="TabView4"]');
  const items = tabView4.locator(":scope > winui-tab-view-item");
  await expect(items).toHaveCount(3);
  const closeButtons = tabView4.locator("button.close");
  await expect(closeButtons).toHaveCount(3);

  await closeButtons.first().click();
  await expect(items).toHaveCount(2);
  await expect(items.first()).toHaveAttribute("heading", "Tab 2 Has Longer Text");

  /* The TabView3 tabs set IsClosable=false -- no close buttons there. */
  await expect(page.locator('[data-x-name="TabView3"] button.close')).toHaveCount(0);
});
