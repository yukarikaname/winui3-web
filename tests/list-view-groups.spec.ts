import { test, expect } from "@playwright/test";

test("ContactsCVS renders 27 contacts in 11 ordered groups", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ListView");
  const list = page.locator('[data-x-name="GroupedListViewCtrl"]');
  await expect(list.locator("winui-list-view-item")).toHaveCount(27, { timeout: 10000 });
  const headers = list.locator(":scope > .group-header");
  await expect(headers).toHaveCount(11);
  expect(await headers.evaluateAll((els) => els.map((el) => el.textContent?.trim()))).toEqual([
    "B",
    "C",
    "D",
    "H",
    "I",
    "L",
    "M",
    "P",
    "R",
    "T",
    "W",
  ]);
  await expect(list.locator("winui-list-view-item").first()).toContainText("Victoria Burke");
  await expect(list.locator("winui-list-view-item").first()).toContainText("Bellows College");
  expect(
    await headers
      .first()
      .locator("winui-text-block")
      .evaluate((el) => getComputedStyle(el).fontSize),
  ).toBe("28px");
  await expect(page.locator('.sample-frame [data-type="CollectionViewSource"]')).toHaveCount(0);

  const sticky = page.locator('[data-x-name="StickySwitch"]');
  await sticky.locator("button").click();
  await expect(list).toHaveAttribute("sticky-groups", "");
  expect(await headers.first().evaluate((el) => getComputedStyle(el).position)).toBe("sticky");
  expect(await headers.first().evaluate((el) => getComputedStyle(el).top)).toBe("0px");
  await sticky.locator("button").click();
  await expect(list).not.toHaveAttribute("sticky-groups", "");
});

test("BaseExample and Control2 receive the same Contact data", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ListView");
  const base = page.locator('[data-x-name="BaseExample"]');
  const control = page.locator('[data-x-name="Control2"]');
  await expect(base.locator("winui-list-view-item")).toHaveCount(27, { timeout: 10000 });
  await expect(control.locator("winui-list-view-item")).toHaveCount(27);
  await expect(base.locator("winui-list-view-item").first()).toHaveText("Kendall Collins");
  await expect(control.locator("winui-list-view-item").first()).toContainText("Kendall Collins");
  await expect(control.locator("winui-list-view-item").first()).toContainText("Adatum Corporation");
  await expect(control.locator("winui-list-view-item").first().locator(".x-shape")).toHaveCSS(
    "width",
    "32px",
  );
});

test("SelectionModeComboBox changes Control2 selection behavior", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ListView");
  const list = page.locator('[data-x-name="Control2"]');
  await expect(list.locator("winui-list-view-item")).toHaveCount(27, { timeout: 10000 });
  const combo = page.locator('.sample-frame winui-combo-box[header="SelectionMode"]');
  await expect(combo).toHaveCount(1);
  await combo.locator("button.root").click();
  await combo.locator(".option").filter({ hasText: "Extended" }).click();
  await expect(list).toHaveAttribute("selection-mode", "extended");

  const items = list.locator("winui-list-view-item");
  await items.nth(0).click();
  await items.nth(1).click({ modifiers: ["ControlOrMeta"] });
  await expect(items.nth(0)).toHaveAttribute("aria-selected", "true");
  await expect(items.nth(1)).toHaveAttribute("aria-selected", "true");

  await combo.locator("button.root").click();
  await combo.locator(".option").filter({ hasText: "None" }).click();
  await expect(list).toHaveAttribute("selection-mode", "none");
  await items.nth(2).click();
  await expect(items.nth(2)).toHaveAttribute("aria-selected", "false");
});
