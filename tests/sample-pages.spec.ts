import { test, expect } from "@playwright/test";

test("TabView renders and switches all three generated SamplePages", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=TabView");
  const example = page.locator(".x-example").nth(1);
  await expect(example).toBeVisible();
  const tabs = example.locator(".tab");
  await expect(tabs).toHaveCount(3);

  const source = example.locator('[data-x-name="SourceElement"]').first();
  await expect(source).toBeVisible();
  await expect(source).toHaveCSS("min-width", "250px");
  await expect(source).toHaveCSS("min-height", "150px");
  await expect(source).toHaveCSS("background-color", "rgb(0, 103, 192)");
  await expect(source).toHaveCSS("grid-row-start", "2");
  await expect(source).toHaveCSS("grid-row-end", "span 2");
  await expect(example.getByText(/Lorem ipsum dolor sit amet/).first()).toBeVisible();

  await tabs.nth(1).click();
  await expect(source).toBeHidden();
  const destination = example.locator('[data-x-name="DestinationElement"]').first();
  await expect(destination).toBeVisible();
  await expect(destination).toHaveCSS("width", "150px");
  await expect(destination).toHaveCSS("height", "200px");
  await expect(destination).toHaveCSS("background-color", "rgb(0, 103, 192)");
  await expect(example.locator('[data-x-name="ContentPanel"]').first()).toHaveCSS(
    "min-height",
    "200px",
  );

  await tabs.nth(2).click();
  await expect(destination).toBeHidden();
  await expect(example.getByText(/Lorem ipsum dolor sit amet/).last()).toBeVisible();
  await expect(example.locator('[data-type="SamplePage1"]')).toHaveCount(0);
  await expect(example.locator('[data-type="SamplePage2"]')).toHaveCount(0);
  await expect(example.locator('[data-type="SamplePage3"]')).toHaveCount(0);
});

test("the generated page preserves the TileHeight resource and checkerboard colors", async ({
  page,
}) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=TabView");
  const example = page.locator(".x-example").nth(1);
  await expect(example).toBeVisible();
  const tiles = example
    .locator(".x-grid > .x-grid")
    .filter({ hasNot: example.locator("winui-text-block") });
  const source = example.locator('[data-x-name="SourceElement"]').first();
  const parent = source.locator("..");
  const backgrounds = await parent.locator(":scope > .x-grid").evaluateAll((items) =>
    items.map((el) => ({
      color: getComputedStyle(el).backgroundColor,
      minHeight: getComputedStyle(el).minHeight,
      margin: getComputedStyle(el).margin,
    })),
  );
  expect(backgrounds.length).toBeGreaterThanOrEqual(5);
  expect(backgrounds.map((entry) => entry.color)).toEqual(
    expect.arrayContaining(["rgb(169, 169, 169)", "rgb(211, 211, 211)", "rgb(0, 103, 192)"]),
  );
  const tileRows = backgrounds.filter((entry) => entry.minHeight !== "auto");
  expect(tileRows.length).toBeGreaterThanOrEqual(5);
  for (const entry of tileRows) expect(entry.minHeight).toBe("150px");
  expect(await tiles.count()).toBeGreaterThan(0);
});
