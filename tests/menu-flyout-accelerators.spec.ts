import { test, expect, type Page } from "@playwright/test";

test("accelerators invoke only while their presenter is open", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(() => {
    const menu = document.createElement("winui-menu-flyout") as any;
    menu.hidden = false;
    menu.innerHTML =
      '<winui-menu-flyout-item id="share" accelerator="Ctrl+S">Share</winui-menu-flyout-item>' +
      '<winui-menu-flyout-item id="delete" accelerator="Delete">Delete</winui-menu-flyout-item>';
    document.body.append(menu);
    (window as any).invocations = [];
    for (const id of ["share", "delete"]) {
      document
        .getElementById(id)!
        .addEventListener("invoke", () => (window as any).invocations.push(id));
    }
  });
  await page.keyboard.press("s");
  expect(await page.evaluate(() => (window as any).invocations)).toEqual([]);
  await page.keyboard.press("Control+s");
  expect(await page.evaluate(() => (window as any).invocations)).toEqual(["share"]);
  await page.keyboard.press("Delete");
  expect(await page.evaluate(() => (window as any).invocations)).toEqual(["share", "delete"]);
  await page.locator("winui-menu-flyout").evaluate((el: any) => (el.hidden = true));
  await page.keyboard.press("Control+s");
  expect(await page.evaluate(() => (window as any).invocations)).toEqual(["share", "delete"]);
});

test("the Gallery maps nested FontIcon glyphs and Ctrl+S", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=MenuFlyout");
  await page.waitForFunction(() =>
    [...document.querySelectorAll(".sample-frame winui-button")].some((el: any) =>
      el.flyout?.querySelector("winui-menu-flyout-item[accelerator='Ctrl+S']"),
    ),
  );
  await page.evaluate(() => {
    const target = [...document.querySelectorAll(".sample-frame winui-button")].find((el: any) =>
      el.flyout?.querySelector("winui-menu-flyout-item[accelerator='Ctrl+S']"),
    );
    target.id = "accelerator-options";
  });
  const options = page.locator("#accelerator-options");
  await options.evaluate((el: any) => el.updateComplete);
  await options.click();
  const share = page
    .locator("body > winui-menu-flyout:not([hidden]) winui-menu-flyout-item")
    .first();
  await expect(share.locator(".icon svg")).toHaveCount(1);
  await share.evaluate((el) => {
    (window as any).shared = false;
    el.addEventListener("invoke", () => ((window as any).shared = true));
  });
  await page.keyboard.press("Control+s");
  expect(await page.evaluate(() => (window as any).shared)).toBe(true);
});

test("the Sort example reports its Tag", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=MenuFlyout");
  await page.waitForFunction(() =>
    [...document.querySelectorAll(".sample-frame winui-app-bar-button")].some((el: any) =>
      el.flyout?.querySelector("winui-menu-flyout-item[tag='rating']"),
    ),
  );
  await page.evaluate(() => {
    const target = [...document.querySelectorAll(".sample-frame winui-app-bar-button")].find(
      (el: any) => el.flyout?.querySelector("winui-menu-flyout-item[tag='rating']"),
    );
    target.id = "sort-options";
  });
  const options = page.locator("#sort-options");
  await options.evaluate((el: any) => el.updateComplete);
  await options.locator("button").click();
  await page
    .locator("winui-menu-flyout:not([hidden]) winui-menu-flyout-item[tag='rating']")
    .click();
  await expect(
    page.locator(".sample-frame winui-text-block").filter({ hasText: "Sort by: rating" }),
  ).toHaveCount(1);
});

test("the Split primary reports its own Text", async ({ page }) => {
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
    target.id = "split-primary-options";
  });
  const options = page.locator("#split-primary-options");
  await options.evaluate((el: any) => el.updateComplete);
  await options.click();
  await page
    .locator("body > winui-menu-flyout:not([hidden]) winui-split-menu-flyout-item .primary")
    .first()
    .click();
  await expect(
    page.locator(".sample-frame winui-text-block").filter({ hasText: "Clicked: Save" }),
  ).toHaveCount(1);
});
