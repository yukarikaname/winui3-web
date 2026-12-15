import { test, expect } from "@playwright/test";

test("AppBarToggleButton cycles through three states only when IsThreeState is set", async ({
  page,
}) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const el = document.createElement("winui-app-bar-toggle-button") as any;
    el.id = "probe";
    el.setAttribute("is-three-state", "");
    document.body.append(el);
    await el.updateComplete;
  });
  const button = page.locator("#probe button");
  await expect(button).toHaveAttribute("aria-pressed", "false");
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "mixed");
  expect(await page.locator("#probe").evaluate((el: any) => el.checked)).toBe(false);
  expect(await page.locator("#probe").evaluate((el: any) => el.indeterminate)).toBe(true);
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "false");

  await page.locator("#probe").evaluate(async (el: any) => {
    el.isThreeState = false;
    await el.updateComplete;
  });
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed", "false");
});

test("the Gallery maps IsThreeState onto AppBarToggleButton", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=AppBarToggleButton");
  const toggle = page.locator(".sample-frame winui-app-bar-toggle-button[is-three-state]").first();
  await expect(toggle).toBeVisible();
  await toggle.locator("button").click();
  await toggle.locator("button").click();
  await expect(toggle.locator("button")).toHaveAttribute("aria-pressed", "mixed");
});
