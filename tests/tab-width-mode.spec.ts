import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, mode: string) {
  await page.goto("/tests/fixture.html");
  await page.evaluate((mode) => {
    const view = document.createElement("winui-tab-view") as any;
    view.id = "probe";
    view.tabWidthMode = mode;
    view.isAddTabButtonVisible = false;
    for (const [heading, icon] of [
      ["Home", "Home"],
      ["A much longer tab", "Favorite"],
    ]) {
      const item = document.createElement("winui-tab-view-item") as any;
      item.setAttribute("heading", heading);
      item.setAttribute("icon", icon);
      item.isClosable = false;
      view.append(item);
    }
    document.body.append(view);
  }, mode);
  await page.evaluate(async () => await (document.querySelector("#probe") as any).updateComplete);
}

test("Equal gives tabs the same width", async ({ page }) => {
  await mount(page, "Equal");
  const widths = await page
    .locator("#probe .tab")
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
  expect(widths[0]).toBe(widths[1]);
});

test("SizeToContent keeps different label widths", async ({ page }) => {
  await mount(page, "SizeToContent");
  const widths = await page
    .locator("#probe .tab")
    .evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width));
  expect(widths[1]).toBeGreaterThan(widths[0]);
});

test("Compact collapses only unselected labels and preserves the icon", async ({ page }) => {
  await mount(page, "Compact");
  const second = page.locator("#probe .tab").nth(1);
  await expect(second.locator(".label")).toBeHidden();
  await expect(second.locator(".tab-icon svg")).toBeVisible();
  expect(await second.evaluate((el) => el.getBoundingClientRect().width)).toBe(32);
  await expect(page.locator("#probe .tab").first().locator(".label")).toBeVisible();
  await second.click();
  await expect(page.locator("#probe .tab").nth(1).locator(".label")).toBeVisible();
});

test("TabItems, ItemTemplate and strip header/footer are programmable", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const view = document.createElement("winui-tab-view") as any;
    view.id = "probe";
    view.itemTemplate = (element: HTMLElement) => element.getAttribute("heading")?.toUpperCase();
    view.tabStripHeader = document.createElement("strong");
    view.tabStripHeader.textContent = "Header";
    view.tabStripFooter = document.createElement("em");
    view.tabStripFooter.textContent = "Footer";
    const item = document.createElement("winui-tab-view-item");
    item.setAttribute("heading", "Document");
    view.tabItems = [item];
    document.body.append(view);
    await view.updateComplete;
  });
  await expect(page.locator("#probe .label")).toHaveText("DOCUMENT");
  await expect(page.locator("#probe .strip-header")).toHaveText("Header");
  await expect(page.locator("#probe .strip-footer")).toHaveText("Footer");
  expect(await page.locator("#probe").evaluate((el: any) => el.tabItems.length)).toBe(1);
});

test("the Gallery maps TabItems and SizeToContent", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=TabView");
  const tabs = page
    .locator('.sample-frame winui-tab-view[tab-width-mode="SizeToContent"]')
    .filter({ hasText: "Home" })
    .first();
  await expect(tabs.locator(".tab").first()).toContainText("Home");
  await expect(tabs.locator(".tab-icon").first()).toBeVisible();
});
