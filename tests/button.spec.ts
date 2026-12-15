import { test, expect } from "@playwright/test";

test("Button aligns its content on both axes", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const el = document.createElement("winui-button") as any;
    el.id = "probe";
    el.textContent = "Content";
    el.horizontalContentAlignment = "Left";
    el.verticalContentAlignment = "Top";
    document.body.append(el);
    await el.updateComplete;
  });
  const host = page.locator("#probe");
  expect(["flex-start", "flow-start"]).toContain(
    await host.evaluate((el) => getComputedStyle(el).justifyContent),
  );
  expect(["flex-start", "flow-start"]).toContain(
    await host.evaluate((el) => getComputedStyle(el).alignItems),
  );
  await host.evaluate(async (el: any) => {
    el.horizontalContentAlignment = "Right";
    el.verticalContentAlignment = "Bottom";
    await el.updateComplete;
  });
  expect(["flex-end", "flow-end"]).toContain(
    await host.evaluate((el) => getComputedStyle(el).justifyContent),
  );
  expect(["flex-end", "flow-end"]).toContain(
    await host.evaluate((el) => getComputedStyle(el).alignItems),
  );
});

test("PositionInSet and SizeOfSet expose collection metadata", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const el = document.createElement("winui-button") as any;
    el.id = "probe";
    el.positionInSet = 2;
    el.sizeOfSet = 3;
    document.body.append(el);
    await el.updateComplete;
  });
  await expect(page.locator("#probe")).toHaveAttribute("aria-posinset", "2");
  await expect(page.locator("#probe")).toHaveAttribute("aria-setsize", "3");
});

test("Button opens an attached Flyout with pointer and keyboard and owns its popup host", async ({
  page,
}) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const button = document.createElement("winui-button") as any;
    button.id = "probe";
    button.textContent = "Options";
    const flyout = document.createElement("winui-command-bar-flyout") as any;
    flyout.id = "owned-flyout";
    button.flyout = flyout;
    document.body.append(button);
    await button.updateComplete;
  });
  await expect(page.locator("body > #owned-flyout")).toHaveCount(1);
  await page.locator("#probe").click();
  await expect(page.locator("#owned-flyout")).toBeVisible();
  await page.locator("#owned-flyout").evaluate((el: any) => el.hide());
  await page.locator("#probe").focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#owned-flyout")).toBeVisible();
  await page.locator("#probe").evaluate((el) => el.remove());
  await expect(page.locator("#owned-flyout")).toHaveCount(0);
});

test("the MenuFlyout sample opens its items beside the Options button", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=MenuFlyout");
  const button = page.locator(".sample-frame winui-button").filter({ hasText: "Options" }).first();
  await button.click();
  const menu = page.locator("body > winui-menu-flyout:not([hidden])").first();
  await expect(menu).toBeVisible();
  await expect(menu).toContainText("Reset");
  const position = await menu.evaluate((el) => ({
    position: getComputedStyle(el).position,
    top: el.getBoundingClientRect().top,
  }));
  const rect = await button.boundingBox();
  expect(position.position).toBe("fixed");
  expect(position.top).toBeGreaterThanOrEqual(rect!.y + rect!.height);
});
