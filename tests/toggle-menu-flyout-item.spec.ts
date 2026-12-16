import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page) {
  await page.goto("/tests/fixture.html");
  await page.evaluate(() => {
    const menu = document.createElement("winui-menu-flyout") as any;
    menu.id = "menu";
    menu.hidden = false;
    menu.innerHTML = `
      <winui-toggle-menu-flyout-item id="repeat" checked>Repeat</winui-toggle-menu-flyout-item>
      <winui-toggle-menu-flyout-item id="shuffle" checked>Shuffle</winui-toggle-menu-flyout-item>`;
    document.body.append(menu);
  });
  await page.evaluate(async () => await (document.querySelector("#menu") as any).updateComplete);
}

test("each invocation toggles IsChecked independently", async ({ page }) => {
  await mount(page);
  await page.locator("#repeat button").click();
  await expect(page.locator("#repeat")).not.toHaveAttribute("checked", "");
  await expect(page.locator("#shuffle")).toHaveAttribute("checked", "");
  await expect(page.locator("#repeat button")).toHaveAttribute("aria-checked", "false");
  await page.locator("#repeat button").click();
  await expect(page.locator("#repeat")).toHaveAttribute("checked", "");
  await expect(page.locator("#repeat .check svg")).toHaveCount(1);
});

test("toggle commands participate in parent keyboard navigation", async ({ page }) => {
  await mount(page);
  await page.locator("#repeat button").focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#shuffle button")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#shuffle")).not.toHaveAttribute("checked", "");
});

test("toggle items also work inside a submenu", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(() => {
    const menu = document.createElement("winui-menu-flyout") as any;
    menu.hidden = false;
    menu.innerHTML = `
      <winui-menu-flyout-sub-item id="sub" text="More">
        <winui-toggle-menu-flyout-item id="nested" checked>Nested</winui-toggle-menu-flyout-item>
      </winui-menu-flyout-sub-item>`;
    document.body.append(menu);
  });
  await page.locator("#sub > button").click();
  await page.locator("#nested button").click();
  await expect(page.locator("#nested")).not.toHaveAttribute("checked", "");
});

test("the Gallery maps ToggleMenuFlyoutItem", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=MenuFlyout");
  await page.waitForFunction(() =>
    [...document.querySelectorAll(".sample-frame winui-button")].some((el: any) =>
      el.flyout?.querySelector("winui-toggle-menu-flyout-item"),
    ),
  );
  await page.evaluate(() => {
    const target = [...document.querySelectorAll(".sample-frame winui-button")].find((el: any) =>
      el.flyout?.querySelector("winui-toggle-menu-flyout-item"),
    );
    if (!target) throw new Error("ToggleMenuFlyoutItem example not found");
    target.id = "toggle-options";
  });
  const options = page.locator("#toggle-options");
  await options.waitFor({ state: "attached" });
  await options.evaluate((el: any) => el.updateComplete);
  await options.click();
  const repeat = page
    .locator("body > winui-menu-flyout:not([hidden]) winui-toggle-menu-flyout-item")
    .first();
  await expect(repeat).toHaveAttribute("checked", "");
  await repeat.locator("button").click();
  await expect(repeat).not.toHaveAttribute("checked", "");
});
