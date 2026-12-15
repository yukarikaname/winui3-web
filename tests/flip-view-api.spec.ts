import { test, expect } from "@playwright/test";

test("ItemTemplate renders owned pages and preserves flip navigation", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const flip = document.createElement("winui-flip-view") as any;
    flip.id = "probe";
    flip.items = ["First", "Second"];
    flip.itemTemplate = (data: unknown) => {
      const bold = document.createElement("b");
      bold.textContent = String(data);
      return bold;
    };
    document.body.append(flip);
    await flip.updateComplete;
  });
  const pages = page.locator("#probe winui-flip-view-item");
  await expect(pages.nth(0).locator("b")).toHaveText("First");
  await expect(pages.nth(1)).toBeHidden();
  await page.locator("#probe .next").click();
  await expect(pages.nth(0)).toBeHidden();
  await expect(pages.nth(1)).toBeVisible();
});

test("AutomationControlType and LocalizedControlType expose list semantics", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const flip = document.createElement("winui-flip-view") as any;
    flip.id = "probe";
    flip.automationControlType = "list";
    flip.localizedControlType = "list";
    document.body.append(flip);
    await flip.updateComplete;
  });
  await expect(page.locator("#probe")).toHaveAttribute("role", "list");
  await expect(page.locator("#probe")).toHaveAttribute("aria-roledescription", "list");
});

test("ItemsPanel=Vertical changes the panel direction", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const flip = document.createElement("winui-flip-view") as any;
    flip.id = "probe";
    flip.itemsPanel = "Vertical";
    flip.items = ["A", "B"];
    document.body.append(flip);
    await flip.updateComplete;
  });
  expect(
    await page.locator("#probe .panel").evaluate((el) => getComputedStyle(el).flexDirection),
  ).toBe("column");
});

test("the Gallery creates five list pages with only the selected one visible", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=FlipView");
  const flip = page.locator(".sample-frame winui-flip-view").first();
  await expect(flip).toHaveAttribute("role", "list");
  await expect(flip).toHaveAttribute("aria-roledescription", "list");
  const pages = flip.locator("winui-flip-view-item");
  await expect(pages).toHaveCount(5);
  await expect(pages.locator("img").first()).toBeVisible();
  await expect(pages.nth(1)).toBeHidden();
});
