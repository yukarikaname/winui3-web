import { test, expect } from "@playwright/test";

const ITEMS = `
  <winui-menu-bar-item id="file" title="File">
    <winui-menu-flyout-item>New</winui-menu-flyout-item>
  </winui-menu-bar-item>
  <winui-menu-bar-item id="edit" title="Edit">
    <winui-menu-flyout-item>Undo</winui-menu-flyout-item>
  </winui-menu-bar-item>
  <winui-menu-bar-item id="help" title="Help">
    <winui-menu-flyout-item>About</winui-menu-flyout-item>
  </winui-menu-bar-item>`;

async function mount(page: import("@playwright/test").Page) {
  await page.goto("/tests/fixture.html");
  await page.evaluate((html) => {
    const bar = document.createElement("winui-menu-bar") as any;
    bar.id = "probe";
    bar.innerHTML = html;
    document.body.append(bar);
  }, ITEMS);
  await page.evaluate(async () => {
    const bar = document.querySelector("#probe") as any;
    await bar.updateComplete;
    await Promise.all(bar.items.map((item: any) => item.updateComplete));
  });
}

test("Title and both Items collections map to real menu content", async ({ page }) => {
  await mount(page);
  await expect(page.locator("#file > button")).toHaveText("File");
  expect(await page.locator("#probe").evaluate((el: any) => el.items.length)).toBe(3);
  expect(await page.locator("#file").evaluate((el: any) => el.items.length)).toBe(1);
  await page.locator("#file").evaluate(async (el: any) => {
    const open = document.createElement("winui-menu-flyout-item");
    open.textContent = "Open";
    el.items = [...el.items, open];
    await el.updateComplete;
  });
  await page.locator("#file > button").click();
  await expect(page.locator("#file winui-menu-flyout-item").nth(1)).toHaveText("Open");
});

test("a closed item cannot steal focus from a newer menu", async ({ page }) => {
  await mount(page);
  await page.locator("#probe").evaluate(async () => {
    const file = document.querySelector("#file") as any;
    const edit = document.querySelector("#edit") as any;
    file.showMenu();
    file.hideMenu();
    edit.showMenu();
    await Promise.all([file.updateComplete, edit.updateComplete]);
  });
  await expect(page.locator("#edit winui-menu-flyout-item button")).toBeFocused();
  await expect(page.locator("#file")).not.toHaveAttribute("open", "");
});

test("RTL reverses arrow navigation and Alt+Down does not open", async ({ page }) => {
  await mount(page);
  await page.evaluate(() => (document.documentElement.dir = "rtl"));
  await page.locator("#file > button").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#edit > button")).toBeFocused();
  await page.keyboard.press("Alt+ArrowDown");
  await expect(page.locator("#edit")).not.toHaveAttribute("open", "");
});

test("the Gallery maps Title and writes the clicked option", async ({ page }) => {
  await page.goto("/index.html?page=MenuBar");
  const bar = page.locator(".sample-frame winui-menu-bar").first();
  await bar.waitFor();
  const file = bar.locator("winui-menu-bar-item").first();
  await file.locator(":scope > button").waitFor();
  await expect(file.locator(":scope > button")).toHaveText("File");
  await file.locator(":scope > button").click();
  const option = file.locator("winui-menu-flyout-item").first();
  await option.locator("button").click();
  expect(
    await bar.evaluate((el) => el.parentElement?.querySelector("winui-text-block")?.textContent),
  ).toBe("You clicked: New");
  await expect(file).not.toHaveAttribute("open", "");
});
