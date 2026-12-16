import { test, expect } from "@playwright/test";

test("the Gallery places variable-sized rectangles in three vertical rows", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=VariableSizedWrapGrid");
  const grid = page.locator(".sample-frame .x-variable-grid");
  await expect(grid).toHaveCount(1);
  await expect(grid).toBeVisible();
  await expect(grid).toHaveAttribute("data-orientation", "vertical");
  await expect(page.locator('.sample-frame [data-type="VariableSizedWrapGrid"]')).toHaveCount(0);
  expect((await grid.boundingBox())?.width).toBe(400);
  expect(await grid.evaluate((el) => getComputedStyle(el).gridAutoFlow)).toBe("column");

  const boxes = await grid.locator(":scope > .x-shape").evaluateAll((els) =>
    els.map((el) => {
      const grid = (el.parentElement as HTMLElement).getBoundingClientRect();
      const rect = el.getBoundingClientRect();
      return {
        x: Math.round(rect.x - grid.x),
        y: Math.round(rect.y - grid.y),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        row: el.style.gridRow,
        column: el.style.gridColumn,
      };
    }),
  );
  expect(boxes).toEqual([
    { x: 0, y: 0, width: 44, height: 44, row: "span 1", column: "span 1" },
    { x: 0, y: 44, width: 44, height: 80, row: "span 2", column: "span 1" },
    { x: 44, y: 0, width: 80, height: 44, row: "span 1", column: "span 2" },
    { x: 44, y: 44, width: 80, height: 80, row: "span 2", column: "span 2" },
  ]);
});

test("OrientationGroup switches between row and column auto-flow", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=VariableSizedWrapGrid");
  const grid = page.locator(".sample-frame .x-variable-grid");
  const horizontal = page.locator(".sample-frame winui-radio-button").filter({
    hasText: "Horizontal",
  });
  const vertical = page.locator(".sample-frame winui-radio-button").filter({ hasText: "Vertical" });

  await horizontal.locator("button").click();
  await expect(grid).toHaveAttribute("data-orientation", "horizontal");
  await expect(horizontal).toHaveAttribute("checked", "");
  await expect(vertical).not.toHaveAttribute("checked", "");
  expect(await grid.evaluate((el) => getComputedStyle(el).gridAutoFlow)).toBe("row");
  expect(await grid.evaluate((el) => el.style.gridTemplateColumns)).toBe("repeat(3, 44px)");
  expect(await grid.evaluate((el) => el.style.gridTemplateRows)).toBe("");

  await vertical.locator("button").click();
  await expect(grid).toHaveAttribute("data-orientation", "vertical");
  await expect(vertical).toHaveAttribute("checked", "");
  await expect(horizontal).not.toHaveAttribute("checked", "");
  expect(await grid.evaluate((el) => getComputedStyle(el).gridAutoFlow)).toBe("column");
  expect(await grid.evaluate((el) => el.style.gridTemplateRows)).toBe("repeat(3, 44px)");
});
