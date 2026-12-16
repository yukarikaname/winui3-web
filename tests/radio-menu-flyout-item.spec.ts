import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page) {
  await page.goto("/tests/fixture.html");
  await page.evaluate(() => {
    const menu = document.createElement("winui-menu-flyout") as any;
    menu.id = "menu";
    menu.hidden = false;
    menu.innerHTML = `
      <winui-radio-menu-flyout-item id="landscape" group-name="orientation">Landscape</winui-radio-menu-flyout-item>
      <winui-radio-menu-flyout-item id="portrait" group-name="orientation" checked>Portrait</winui-radio-menu-flyout-item>
      <winui-radio-menu-flyout-item id="small" group-name="size" checked>Small icons</winui-radio-menu-flyout-item>
      <winui-radio-menu-flyout-item id="medium" group-name="size">Medium icons</winui-radio-menu-flyout-item>`;
    document.body.append(menu);
  });
  await page.evaluate(async () => await (document.querySelector("#menu") as any).updateComplete);
}

test("click selects one item per GroupName without unchecking on a second click", async ({
  page,
}) => {
  await mount(page);
  await page.locator("#landscape button").click();
  await expect(page.locator("#landscape")).toHaveAttribute("checked", "");
  await expect(page.locator("#portrait")).not.toHaveAttribute("checked", "");
  await expect(page.locator("#small")).toHaveAttribute("checked", "");
  await page.locator("#landscape button").click();
  await expect(page.locator("#landscape")).toHaveAttribute("checked", "");
  await expect(page.locator("#landscape button")).toHaveAttribute("aria-checked", "true");
  await page.locator("#medium button").click();
  await expect(page.locator("#medium")).toHaveAttribute("checked", "");
  await expect(page.locator("#small")).not.toHaveAttribute("checked", "");
});

test("programmatic checked changes update the group and allow false", async ({ page }) => {
  await mount(page);
  await page.locator("#landscape").evaluate((el: any) => (el.checked = true));
  await expect(page.locator("#portrait")).not.toHaveAttribute("checked", "");
  await page.locator("#landscape").evaluate((el: any) => (el.checked = false));
  await expect(page.locator("#landscape")).not.toHaveAttribute("checked", "");
  await expect(page.locator("#portrait")).not.toHaveAttribute("checked", "");
  await page.locator("#portrait").evaluate((el: any) => (el.checked = true));
  await expect(page.locator("#portrait")).toHaveAttribute("checked", "");
});

test("radio commands participate in parent keyboard navigation", async ({ page }) => {
  await mount(page);
  await page.locator("#landscape button").focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#portrait button")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#small button")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#small")).toHaveAttribute("checked", "");
});

test("the Gallery selects a radio option and closes the menu", async ({ page }) => {
  await page.goto("/index.html?page=MenuBar");
  const bar = page.locator(".sample-frame winui-menu-bar").nth(2);
  await bar.waitFor({ state: "attached" });
  const view = bar.locator("winui-menu-bar-item").nth(2);
  await view.locator(":scope > button").click();
  const landscape = view
    .locator("winui-radio-menu-flyout-item[group-name='OrientationGroup']")
    .first();
  await landscape.locator("button").click();
  await expect(landscape).toHaveAttribute("checked", "");
  await expect(view).not.toHaveAttribute("open", "");
  expect(
    await bar.evaluate((el) => el.parentElement?.querySelector("winui-text-block")?.textContent),
  ).toBe("You clicked: Landscape");
});
