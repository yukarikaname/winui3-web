import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page) {
  await page.goto("/tests/fixture.html");
  await page.evaluate(() => {
    const menu = document.createElement("winui-menu-flyout") as any;
    menu.id = "menu";
    menu.hidden = false;
    menu.innerHTML = `
      <winui-menu-flyout-sub-item id="sub" text="New">
        <winui-menu-flyout-item id="plain">Plain Text Document</winui-menu-flyout-item>
        <winui-menu-flyout-item id="rich">Rich Text Document</winui-menu-flyout-item>
      </winui-menu-flyout-sub-item>
      <winui-menu-flyout-item id="open">Open</winui-menu-flyout-item>`;
    document.body.append(menu);
  });
  await page.evaluate(async () => {
    const menu = document.querySelector("#menu") as any;
    const sub = document.querySelector("#sub") as any;
    await Promise.all([menu.updateComplete, sub.updateComplete]);
  });
}

test("Text and Items open a real nested presenter", async ({ page }) => {
  await mount(page);
  await expect(page.locator("#sub > button .label")).toHaveText("New");
  expect(await page.locator("#sub").evaluate((el: any) => el.items.length)).toBe(2);
  await expect(page.locator("#sub .submenu")).toBeHidden();
  await page.locator("#sub > button").click();
  await expect(page.locator("#sub")).toHaveAttribute("open", "");
  await expect(page.locator("#plain")).toBeVisible();
});

test("arrows enter and leave the submenu without closing its parent", async ({ page }) => {
  await mount(page);
  await page.locator("#sub > button").focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#plain button")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#rich button")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#sub > button")).toBeFocused();
  await expect(page.locator("#sub")).not.toHaveAttribute("open", "");
  await expect(page.locator("#menu")).not.toHaveAttribute("hidden", "");
  await page.keyboard.press("Enter");
  await expect(page.locator("#plain button")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator("#sub")).not.toHaveAttribute("open", "");
  await expect(page.locator("#menu")).not.toHaveAttribute("hidden", "");
});

test("RTL swaps the submenu keys and hover opens and closes", async ({ page }) => {
  await mount(page);
  await page.evaluate(() => (document.documentElement.dir = "rtl"));
  await page.locator("#sub > button").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#plain button")).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#sub > button")).toBeFocused();
  await page.locator("#sub > button").hover();
  await expect(page.locator("#sub")).toHaveAttribute("open", "");
  await page.locator("body").hover({ position: { x: 0, y: 0 } });
  await expect(page.locator("#sub")).not.toHaveAttribute("open", "");
});

test("the Gallery opens a nested item and reports its command", async ({ page }) => {
  await page.goto("/index.html?page=MenuBar");
  const bar = page.locator(".sample-frame winui-menu-bar").nth(2);
  await bar.waitFor({ state: "attached" });
  const file = bar.locator("winui-menu-bar-item").first();
  await file.locator(":scope > button").click();
  const sub = file.locator("winui-menu-flyout-sub-item");
  await sub.locator(":scope > button").click();
  await expect(sub.locator("winui-menu-flyout-item").first()).toBeVisible();
  await sub.locator("winui-menu-flyout-item button").first().click();
  expect(
    await bar.evaluate((el) => el.parentElement?.querySelector("winui-text-block")?.textContent),
  ).toBe("You clicked: Plain Text Document");
});
