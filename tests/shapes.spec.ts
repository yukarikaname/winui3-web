import { test, expect, type Page } from "@playwright/test";

async function nudge(page: Page, name: string) {
  const slider = page.locator(`[data-x-name="${name}"] .root`);
  await slider.scrollIntoViewIfNeeded();
  await slider.focus();
  await page.keyboard.press("ArrowRight");
}

test("Shape maps ellipse, rectangle and polygon with live Slider bindings", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=Shape");
  const ellipse = page.locator('.x-shape[data-shape="ellipse"]');
  await expect(ellipse).toBeVisible();
  await expect(ellipse).toHaveCSS("height", "100px");
  await nudge(page, "slider1");
  await expect(ellipse).toHaveCSS("height", "101px");

  const rectangle = page.locator('.x-shape[data-shape="rectangle"]');
  await expect(rectangle).toHaveCSS("border-radius", "0px");
  await nudge(page, "recSlider5");
  await expect(rectangle).toHaveCSS("border-radius", "1px 0px");

  const polygon = page.locator('svg[data-shape="polygon"] polygon');
  await expect(polygon).toHaveAttribute("points", "10,100 60,40 200,40 250,100");
  expect(await polygon.evaluate((el) => getComputedStyle(el).fill)).toBe("rgb(70, 130, 180)");
  await expect(polygon).toHaveCSS("stroke-width", "2px");
  await nudge(page, "polySlider1");
  await expect(polygon).toHaveCSS("stroke-width", "3px");
  await expect(page.locator('.sample-frame [data-type="Polygon"]')).toHaveCount(0);
});

test("Line renders native coordinates, polyline points and SVG path data", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=Line");
  const line = page.locator('svg[data-shape="line"] line');
  await expect(line).toHaveAttribute("x1", "0");
  await expect(line).toHaveAttribute("y1", "0");
  await expect(line).toHaveAttribute("x2", "200");
  await expect(line).toHaveAttribute("y2", "0");
  await expect(line).toHaveCSS("stroke-width", "5px");
  await nudge(page, "lineSlider3");
  await expect(line).toHaveAttribute("x2", "201");
  await nudge(page, "lineSlider5");
  await expect(line).toHaveCSS("stroke-width", "6px");

  await expect(page.locator('svg[data-shape="polyline"] polyline')).toHaveAttribute(
    "points",
    "10,100 60,40 200,40 250,100",
  );
  await expect(page.locator('svg[data-shape="path"] path')).toHaveAttribute(
    "d",
    "M 10,100 C 100,25 300,250 400,75 H 200",
  );

  const example = page.locator('[data-x-name="Example6"]');
  const point = example.locator("winui-text-block").filter({ hasText: "Point #1: (10,100)" });
  await expect(point).toBeHidden();
  await page.locator('[data-x-name="ToggleSwitch"] button').click();
  await expect(point).toBeVisible();
});

test("GeometryGroup composes line, ellipse and the generated Rect", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=Line");
  const group = page.locator('[data-x-name="Example7"] svg[data-shape="path"] > g');
  await expect(group).toHaveAttribute("fill-rule", "evenodd");
  expect(await group.evaluate((el) => getComputedStyle(el).fill)).toBe("rgb(204, 204, 255)");
  await expect(group).toHaveCSS("stroke-width", "4px");
  const line = group.locator("line");
  await expect(line).toHaveAttribute("x1", "10");
  await expect(line).toHaveAttribute("y1", "10");
  await expect(line).toHaveAttribute("x2", "50");
  await expect(line).toHaveAttribute("y2", "30");
  const ellipse = group.locator("ellipse");
  await expect(ellipse).toHaveAttribute("cx", "40");
  await expect(ellipse).toHaveAttribute("cy", "70");
  await expect(ellipse).toHaveAttribute("rx", "30");
  await expect(ellipse).toHaveAttribute("ry", "30");
  const rect = group.locator("rect");
  await expect(rect).toHaveAttribute("x", "30");
  await expect(rect).toHaveAttribute("y", "55");
  await expect(rect).toHaveAttribute("width", "100");
  await expect(rect).toHaveAttribute("height", "30");

  await nudge(page, "geogroupslider1");
  await expect(ellipse).toHaveAttribute("rx", "31");
  await nudge(page, "geogroupslider2");
  await expect(ellipse).toHaveAttribute("ry", "31");
  for (const type of ["GeometryGroup", "LineGeometry", "EllipseGeometry", "RectangleGeometry"]) {
    await expect(page.locator(`.sample-frame [data-type="${type}"]`)).toHaveCount(0);
  }
});
