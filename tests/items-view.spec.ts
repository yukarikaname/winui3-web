import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, props: Record<string, string> = {}) {
  await page.goto("/tests/fixture.html");
  await page.evaluate((props) => {
    const view = document.createElement("winui-items-view") as any;
    view.id = "probe";
    for (const [name, value] of Object.entries(props)) view.setAttribute(name, value);
    view.innerHTML =
      "<winui-list-view-item>A</winui-list-view-item><winui-list-view-item>B</winui-list-view-item><winui-list-view-item>C</winui-list-view-item>";
    document.body.append(view);
  }, props);
  await page.evaluate(async () => await (document.querySelector("#probe") as any).updateComplete);
}

const selected = (page: Page) =>
  page.locator("#probe winui-list-view-item[selected]").allTextContents();

test("Single, Multiple and None apply their selection models", async ({ page }) => {
  await mount(page);
  await page.locator("#probe winui-list-view-item").nth(0).click();
  await page.locator("#probe winui-list-view-item").nth(1).click();
  expect(await selected(page)).toEqual(["B"]);

  await mount(page, { "selection-mode": "Multiple" });
  await page.locator("#probe winui-list-view-item").nth(0).click();
  await page.locator("#probe winui-list-view-item").nth(1).click();
  expect(await selected(page)).toEqual(["A", "B"]);
  await page.locator("#probe winui-list-view-item").nth(0).click();
  expect(await selected(page)).toEqual(["B"]);

  await mount(page, { "selection-mode": "None" });
  await page.locator("#probe winui-list-view-item").first().click();
  expect(await selected(page)).toEqual([]);
});

test("Extended supports Shift ranges, Ctrl toggles and Ctrl+A", async ({ page }) => {
  await mount(page, { "selection-mode": "Extended" });
  const items = page.locator("#probe winui-list-view-item");
  await items.nth(0).click();
  await items.nth(2).click({ modifiers: ["Shift"] });
  expect(await selected(page)).toEqual(["A", "B", "C"]);
  await items.nth(1).click({ modifiers: ["ControlOrMeta"] });
  expect(await selected(page)).toEqual(["A", "C"]);
  await page.keyboard.press("ControlOrMeta+a");
  expect(await selected(page)).toEqual(["A", "B", "C"]);
});

test("invocation uses Tap for None and DoubleTap for selectable modes", async ({ page }) => {
  await mount(page);
  await page.locator("#probe").evaluate((el) => {
    (el as any).calls = 0;
    el.addEventListener("item-invoked", () => (el as any).calls++);
  });
  await page.locator("#probe winui-list-view-item").first().click();
  expect(await page.locator("#probe").evaluate((el: any) => el.calls)).toBe(0);
  await page.locator("#probe").evaluate(async (el: any) => {
    el.isItemInvokedEnabled = true;
    await el.updateComplete;
  });
  await page.locator("#probe winui-list-view-item").first().dblclick();
  expect(await page.locator("#probe").evaluate((el: any) => el.calls)).toBe(1);

  await mount(page, { "selection-mode": "None", "is-item-invoked-enabled": "" });
  await page.locator("#probe").evaluate((el) => {
    (el as any).calls = 0;
    el.addEventListener("item-invoked", () => (el as any).calls++);
  });
  await page.locator("#probe winui-list-view-item").first().click();
  expect(await page.locator("#probe").evaluate((el: any) => el.calls)).toBe(1);
});

test("Select updates CurrentItemIndex and raises SelectionChanged", async ({ page }) => {
  await mount(page);
  await page.locator("#probe").evaluate((el) => {
    (el as any).selectedIndex = -2;
    el.addEventListener("selection-change", (event) => {
      (el as any).selectedIndex = (event as CustomEvent<number>).detail;
    });
    (el as any).select(1);
  });
  expect(await selected(page)).toEqual(["B"]);
  expect(await page.locator("#probe").evaluate((el: any) => el.currentItemIndex)).toBe(1);
  expect(await page.locator("#probe").evaluate((el: any) => el.selectedIndex)).toBe(1);
});

test("TabFocusNavigation supports Local, Once and Cycle", async ({ page }) => {
  await mount(page);
  expect(
    await page
      .locator("#probe winui-list-view-item")
      .evaluateAll((els) => els.map((el) => el.tabIndex)),
  ).toEqual([0, 0, 0]);
  await mount(page, { "tab-focus-navigation": "Once" });
  expect(
    await page
      .locator("#probe winui-list-view-item")
      .evaluateAll((els) => els.map((el) => el.tabIndex)),
  ).toEqual([0, -1, -1]);
  await mount(page, { "tab-focus-navigation": "Cycle" });
  await page.locator("#probe winui-list-view-item").last().focus();
  await page.keyboard.press("Tab");
  expect(
    await page
      .locator("#probe winui-list-view-item")
      .first()
      .evaluate((el) => el.matches(":focus")),
  ).toBe(true);
});

test("ItemTemplate renders owned items", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const view = document.createElement("winui-items-view") as any;
    view.id = "probe";
    view.items = ["Alpha", "Beta"];
    view.itemTemplate = (data: unknown) => {
      const bold = document.createElement("b");
      bold.textContent = String(data);
      return bold;
    };
    document.body.append(view);
    await view.updateComplete;
  });
  await expect(page.locator("#probe winui-list-view-item b").allTextContents()).resolves.toEqual([
    "Alpha",
    "Beta",
  ]);
  await page.locator("#probe").evaluate((el) => {
    (el as any).invoked = "";
    el.setAttribute("selection-mode", "None");
    el.setAttribute("is-item-invoked-enabled", "");
    el.addEventListener("item-invoked", (event) => {
      (el as any).invoked = (event as CustomEvent<string>).detail;
    });
  });
  await page.locator("#probe winui-list-view-item").first().click();
  expect(await page.locator("#probe").evaluate((el: any) => el.invoked)).toBe("Alpha");
});

test("the Gallery maps SelectionMode and TabFocusNavigation", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ItemsView");
  await expect(
    page.locator('.sample-frame winui-items-view[selection-mode="Multiple"]').first(),
  ).toBeVisible();
  await page.goto("/index.html?w=1200&h=800&theme=light&page=Iconography");
  await expect(
    page.locator('.sample-frame winui-items-view[tab-focus-navigation="once"]').first(),
  ).toBeVisible();
});
