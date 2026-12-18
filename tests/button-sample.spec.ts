import { test, expect } from "@playwright/test";

test("Button reports the named source button and exposes its actual TypeScript", async ({
  page,
}) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=Button");
  await page.locator('[data-x-name="Button1"]').click();
  await expect(page.locator('[data-x-name="Control1Output"]')).toHaveText("You clicked: Button1");
  await page.locator('[data-x-name="Button2"]').click();
  await expect(page.locator('[data-x-name="Control2Output"]')).toHaveText("You clicked: Button2");
  const example = page.locator(".sample-frame .x-example").first();
  await example.locator("winui-expander").evaluate((el) => el.setAttribute("expanded", ""));
  await expect(example.locator(".x-code-tab")).toHaveText("TypeScript");
  await expect(example.locator(".x-code-body")).toContainText("bindButtonSample");
  await expect(example.locator(".x-code-body")).toContainText("You clicked:");
  await expect(example.locator(".x-code-body")).not.toContainText("RoutedEventArgs");
});
