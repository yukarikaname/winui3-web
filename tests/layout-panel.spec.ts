import { test, expect } from "@playwright/test";

/* The layout's values are integer device-independent pixels -- spacing 8, the measured
   heights 92/80/88/96, the pair widths 263 -- but webkit under a loaded runner drifted
   a row offset by 0.127px once, so the geometry assertions keep half a pixel of room
   (toBeCloseTo precision 0) instead of a thousandth. */

test("FeaturedTileLayout spans the first item and arranges four measured pairs", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=LayoutPanel");
  const panel = page.locator('[data-x-name="LayoutPanel1"]');
  await expect(panel).toHaveAttribute("data-layout", "featured");
  await expect(panel).toHaveAttribute("data-spacing", "8");
  await panel.evaluate((el) => (el.style.width = "560px"));
  await expect(panel.locator(":scope > .x-border").first()).toHaveCSS("width", "534px");
  const boxes = await panel.locator(":scope > .x-border").evaluateAll((items) =>
    items.map((el) => {
      const rect = el.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    }),
  );
  expect(boxes).toHaveLength(9);
  expect(boxes[0].width).toBeCloseTo(534, 0);
  expect(boxes[0].height).toBeCloseTo(96, 0);
  const rows = [
    { y: 104, height: 92 },
    { y: 204, height: 80 },
    { y: 292, height: 88 },
    { y: 388, height: 96 },
  ];
  const origin = boxes[0].y;
  for (let pair = 0; pair < rows.length; pair += 1) {
    const left = boxes[pair * 2 + 1];
    const right = boxes[pair * 2 + 2];
    expect(left.y - origin).toBeCloseTo(rows[pair].y, 0);
    expect(right.y - origin).toBeCloseTo(rows[pair].y, 0);
    expect(left.height).toBeCloseTo(rows[pair].height, 0);
    expect(right.height).toBeCloseTo(rows[pair].height, 0);
    expect(left.width).toBeCloseTo(263, 0);
    expect(right.width).toBeCloseTo(263, 0);
    expect(right.x - left.x).toBeCloseTo(271, 0);
  }
  expect(await panel.evaluate((el) => el.getBoundingClientRect().height)).toBeCloseTo(510, 0);
  await expect(page.locator('.sample-frame [data-type="LayoutPanel"]')).toHaveCount(0);
  await expect(page.locator('.sample-frame [data-type="FeaturedTileLayout"]')).toHaveCount(0);
});

test("RadioButtons switch to StackLayout and the slider changes both layouts' spacing", async ({
  page,
}) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=LayoutPanel");
  const panel = page.locator('[data-x-name="LayoutPanel1"]');
  await panel.evaluate((el) => (el.style.width = "560px"));
  await expect(panel.locator(":scope > .x-border").first()).toHaveCSS("width", "534px");
  const stack = page.locator('winui-radio-button[data-tag="Stack"]');
  await stack.click();
  await expect(panel).toHaveAttribute("data-layout", "stack");
  let boxes = await panel.locator(":scope > .x-border").evaluateAll((items) =>
    items.map((el) => {
      const rect = el.getBoundingClientRect();
      return { y: rect.y, width: rect.width, height: rect.height };
    }),
  );
  expect(boxes[0].width).toBeCloseTo(534, 0);
  expect(boxes[1].y - boxes[0].y).toBeCloseTo(104, 0);
  expect(boxes[1].height).toBeCloseTo(72, 0);
  expect(boxes[2].y - boxes[0].y).toBeCloseTo(184, 0);
  expect(boxes[2].height).toBeCloseTo(92, 0);
  expect(await panel.evaluate((el) => el.getBoundingClientRect().height)).toBeCloseTo(822, 0);

  await page.locator('winui-radio-button[data-tag="Featured"]').click();
  await expect(panel).toHaveAttribute("data-layout", "featured");
  const slider = page.locator(".x-example-options winui-slider .root");
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(panel).toHaveAttribute("data-spacing", "10");
  boxes = await panel.locator(":scope > .x-border").evaluateAll((items) =>
    items.map((el) => {
      const rect = el.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    }),
  );
  expect(boxes[1].y - boxes[0].y).toBeCloseTo(106, 0);
  expect(boxes[1].width).toBeCloseTo(262, 0);
  expect(boxes[2].x - boxes[1].x).toBeCloseTo(272, 0);
  await stack.click();
  await expect(panel).toHaveAttribute("data-layout", "stack");
  expect(boxes[0].width).toBeCloseTo(534, 0);
});
