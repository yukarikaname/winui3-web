import { test, expect } from "@playwright/test";

async function choose(combo: import("@playwright/test").Locator, name: string) {
  await combo.locator(".root").click();
  await expect(combo.locator(".root")).toHaveAttribute("aria-expanded", "true");
  await combo.getByRole("option", { name, exact: true }).click();
}

test("BasicItemsView loads 13 real images and invokes by double-click and Enter", async ({
  page,
}) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ItemsView");
  const view = page.locator('[data-x-name="BasicItemsView"]');
  const items = view.locator("winui-list-view-item");
  await expect(items).toHaveCount(13);
  await expect(items.first().locator(".x-image-item")).toHaveCSS("width", "200px");
  await expect(items.first().locator(".x-image-item")).toHaveCSS("height", "140px");
  await expect(items.first().locator("img")).toHaveAttribute(
    "src",
    /\/Assets\/SampleMedia\/LandscapeImage1\.jpg$/,
  );
  await expect
    .poll(async () =>
      items
        .first()
        .locator("img")
        .evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBeGreaterThan(0);
  await items.first().dblclick();
  await expect(page.locator('[data-x-name="tblBasicInvokeOutput"]')).toHaveText(
    "You invoked Item 1.",
  );
  await items.nth(1).focus();
  await page.keyboard.press("Enter");
  await expect(page.locator('[data-x-name="tblBasicInvokeOutput"]')).toHaveText(
    "You invoked Item 2.",
  );
});

test("UniformGrid selection reports counts and None invokes by Tap and Space", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ItemsView");
  const view = page.locator('[data-x-name="SwappableSelectionModesItemsView"]');
  const items = view.locator("winui-list-view-item");
  await expect(items).toHaveCount(13);
  await expect(view.locator(".items")).toHaveCSS("gap", "5px");
  expect(
    await view
      .locator(".items")
      .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length),
  ).toBe(3);
  await items.nth(0).click();
  await items.nth(1).click();
  await expect(page.locator('[data-x-name="tblSelectionOutput"]')).toHaveText(
    "You have selected 2 item(s).",
  );
  await choose(page.locator('[data-x-name="cmbSelectionMode"]'), "None");
  await expect(page.locator('[data-x-name="tblSelectionOutput"]')).toHaveText(
    "You have selected 0 item(s).",
  );
  await expect(items.nth(0)).not.toHaveAttribute("selected", "");
  await page.locator('[data-x-name="chkIsItemInvokedEnabled"]').click();
  await items.nth(0).click();
  await expect(page.locator('[data-x-name="tblInvocationOutput"]')).toHaveText(
    "You invoked Item 1.",
  );
  await items.nth(1).focus();
  await page.keyboard.press("Space");
  await expect(page.locator('[data-x-name="tblInvocationOutput"]')).toHaveText(
    "You invoked Item 2.",
  );
});

test("SwappableLayouts changes real item geometry and all option panels", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ItemsView");
  const view = page.locator('[data-x-name="SwappableLayoutsItemsView"]');
  const items = view.locator("winui-list-view-item");
  await expect(items).toHaveCount(13);
  await expect(items.first()).toHaveCSS("height", "160px");
  const layoutRadio = (name: string) => page.getByRole("radio", { name, exact: true });
  await layoutRadio("UniformGridLayout").click();
  await expect(view).toHaveAttribute("layout", "uniform-grid");
  await expect(view.locator(".items")).toHaveCSS("gap", "5px");
  await expect(page.locator('[data-x-name="spUniformGridLayoutOptions"]')).toBeVisible();
  // The real input drives the NumberBox: validate -> setValue -> "change" -> the binder.
  await page.locator('[data-x-name="nbMaximumRowsOrColumns"] input').fill("4");
  await page.locator('[data-x-name="nbMaximumRowsOrColumns"] input').press("Enter");
  expect(
    await view
      .locator(".items")
      .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(" ").length),
  ).toBe(4);

  await layoutRadio("StackLayout").click();
  await expect(view).toHaveAttribute("layout", "stack");
  await expect(page.locator('[data-x-name="spStackLayoutOptions"]')).toBeVisible();
  await expect(items.first().locator("div").first()).toHaveCSS("width", "480px");
  await expect(view.locator(".items")).toHaveCSS("gap", "5px");

  await layoutRadio("LinedFlowLayout").click();
  await page.locator('[data-x-name="rbSmallLineHeight"]').locator("button").click();
  await expect(page.locator('[data-x-name="spLinedFlowLayoutOptions"]')).toBeVisible();
  await expect(items.first()).toHaveCSS("height", "80px");
  await page.locator('[data-x-name="nbLineSpacing"] input').fill("12");
  await page.locator('[data-x-name="nbLineSpacing"] input').press("Enter");
  await page.locator('[data-x-name="nbMinItemSpacing"] input').fill("9");
  await page.locator('[data-x-name="nbMinItemSpacing"] input').press("Enter");
  await expect
    .poll(async () =>
      items.evaluateAll((elements) => {
        const rows = [
          ...new Set(elements.map((el) => Math.round(el.getBoundingClientRect().y))),
        ].sort((a, b) => a - b);
        return rows[1] - rows[0];
      }),
    )
    .toBe(92);
  const geometry = await items.evaluateAll((elements) => {
    const first = elements[0].getBoundingClientRect();
    const second = elements[1].getBoundingClientRect();
    return { delta: second.x - first.x, width: first.width };
  });
  expect(geometry.delta).toBeCloseTo(geometry.width + 9, 3);
});
