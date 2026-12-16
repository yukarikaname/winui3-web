import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page) {
  await page.goto("/tests/fixture.html");
  await page.evaluate(() => {
    const menu = document.createElement("winui-menu-flyout") as any;
    menu.hidden = false;
    menu.innerHTML = `
      <winui-split-menu-flyout-item id="save" text="Save">
        <winui-menu-flyout-item id="docx">Save as .docx</winui-menu-flyout-item>
        <winui-menu-flyout-item id="pdf">Save as .pdf</winui-menu-flyout-item>
      </winui-split-menu-flyout-item>`;
    document.body.append(menu);
  });
  await page.evaluate(
    async () => await (document.querySelector("winui-menu-flyout") as any).updateComplete,
  );
}

test("primary invokes without opening and secondary toggles the submenu", async ({ page }) => {
  await mount(page);
  await page.locator("#save").evaluate((el) => {
    (window as any).invocations = 0;
    el.addEventListener("invoke", () => (window as any).invocations++);
  });
  await page.locator("#save .primary").click();
  expect(await page.evaluate(() => (window as any).invocations)).toBe(1);
  await expect(page.locator("#save")).not.toHaveAttribute("open", "");
  await page.locator("#save .secondary").click();
  await expect(page.locator("#save")).toHaveAttribute("open", "");
  await expect(page.locator("#docx")).toBeVisible();
  await page.locator("#save .secondary").click();
  await expect(page.locator("#save")).not.toHaveAttribute("open", "");
});

test("internal arrows move between primary and secondary and Enter opens", async ({ page }) => {
  await mount(page);
  await page.locator("#save .primary").focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#save .secondary")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#save .primary")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#save .secondary")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.locator("#docx button")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.locator("#save .secondary")).toBeFocused();
  await expect(page.locator("#save")).not.toHaveAttribute("open", "");
});

test("the Gallery reports a nested split command", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=MenuFlyout");
  await page.waitForFunction(() =>
    [...document.querySelectorAll(".sample-frame winui-button")].some((el: any) =>
      el.flyout?.querySelector("winui-split-menu-flyout-item"),
    ),
  );
  await page.evaluate(() => {
    const target = [...document.querySelectorAll(".sample-frame winui-button")].find((el: any) =>
      el.flyout?.querySelector("winui-split-menu-flyout-item"),
    );
    if (!target) throw new Error("SplitMenuFlyoutItem example not found");
    target.id = "split-options";
  });
  const options = page.locator("#split-options");
  await options.evaluate((el: any) => el.updateComplete);
  await options.click();
  const save = page
    .locator("body > winui-menu-flyout:not([hidden]) winui-split-menu-flyout-item")
    .first();
  await save.locator(".secondary").focus();
  await page.keyboard.press("Enter");
  await save.locator("winui-menu-flyout-item button").first().click();
  await expect(
    page.locator(".sample-frame winui-text-block").filter({ hasText: "Clicked: Save as .docx" }),
  ).toHaveCount(1);
});
