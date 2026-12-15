import { test, expect } from "@playwright/test";

async function mount(page: import("@playwright/test").Page, tag: string) {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async (tag) => {
    const host = document.createElement(tag) as any;
    host.id = "probe";
    const flyout = document.createElement("winui-command-bar-flyout") as any;
    flyout.id = "flyout";
    host.flyout = flyout;
    document.body.append(host);
    await host.updateComplete;
  }, tag);
}

test("DropDownButton opens and closes its Flyout with expanded state", async ({ page }) => {
  await mount(page, "winui-drop-down-button");
  await page.locator("#probe button").click();
  await expect(page.locator("#probe")).toHaveAttribute("expanded", "");
  await expect(page.locator("#flyout")).toBeVisible();
  await page.locator("#probe button").click();
  await expect(page.locator("#flyout")).toBeHidden();
});

test("SplitButton invokes primary without opening and expands only from secondary", async ({
  page,
}) => {
  await mount(page, "winui-split-button");
  await page
    .locator("#probe")
    .evaluate((el) => el.addEventListener("invoke", () => el.setAttribute("data-invoked", "")));
  await page.locator("#probe .primary").click();
  await expect(page.locator("#probe")).toHaveAttribute("data-invoked", "");
  await expect(page.locator("#flyout")).toBeHidden();
  await page.locator("#probe .secondary").click();
  await expect(page.locator("#flyout")).toBeVisible();
});

test("ToggleSplitButton keeps checked and flyout state independent", async ({ page }) => {
  await mount(page, "winui-toggle-split-button");
  await page.locator("#probe .primary").click();
  await expect(page.locator("#probe")).toHaveAttribute("checked", "");
  await expect(page.locator("#flyout")).toBeHidden();
  await page.locator("#probe .secondary").click();
  await expect(page.locator("#flyout")).toBeVisible();
  await expect(page.locator("#probe")).toHaveAttribute("checked", "");
});

test("the DropDownButton sample opens its mapped menu", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=DropDownButton");
  const button = page.locator(".sample-frame winui-drop-down-button").first();
  await button.locator("button").click();
  await expect(page.locator("body > winui-menu-flyout:not([hidden])").first()).toBeVisible();
  await expect(button).toHaveAttribute("expanded", "");
});
