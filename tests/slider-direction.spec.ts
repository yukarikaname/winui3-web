import { test, expect, type Page } from "@playwright/test";

async function mount(
  page: Page,
  props: Record<string, string> = {},
  size = { width: 118, height: 32 },
) {
  await page.goto("/tests/fixture.html");
  await page.evaluate(
    ({ props, size }) => {
      const el = document.createElement("winui-slider") as any;
      el.id = "probe";
      for (const [name, value] of Object.entries(props)) el.setAttribute(name, value);
      el.style.width = size.width + "px";
      el.style.minWidth = size.width + "px";
      el.style.height = size.height + "px";
      document.body.append(el);
    },
    { props, size },
  );
  await page.evaluate(async () => await (document.querySelector("#probe") as any).updateComplete);
}

const value = (page: Page) => page.locator("#probe").evaluate((el: any) => el.value);

test("pointer input snaps to StepFrequency over the 100px thumb travel", async ({ page }) => {
  await mount(page, { min: "0", max: "1", value: "0", "step-frequency": "0.1" });
  const root = await page.locator("#probe .root").boundingBox();
  await page.mouse.click(root!.x + 9 + 26, root!.y + 16);
  expect(await value(page)).toBeCloseTo(0.3, 10);
});

test("SnapsTo=Ticks uses TickFrequency for dragging and small keyboard steps", async ({ page }) => {
  await mount(page, {
    min: "0",
    max: "1",
    value: "0",
    "small-change": "0.05",
    "large-change": "1",
    "step-frequency": "0.1",
    "tick-frequency": "0.25",
    "snaps-to": "Ticks",
  });
  const root = await page.locator("#probe .root").boundingBox();
  await page.mouse.click(root!.x + 9 + 26, root!.y + 16);
  expect(await value(page)).toBeCloseTo(0.25, 10);
  await page.locator("#probe .root").press("ArrowRight");
  expect(await value(page)).toBeCloseTo(0.5, 10);
  await page.locator("#probe .root").press("PageUp");
  expect(await value(page)).toBe(1);
});

test("SmallChange and LargeChange snap to StepFrequency", async ({ page }) => {
  await mount(page, {
    min: "0",
    max: "10",
    value: "0",
    "small-change": "0.5",
    "large-change": "2",
    "step-frequency": "0.5",
  });
  const root = page.locator("#probe .root");
  await root.press("ArrowRight");
  expect(await value(page)).toBe(0.5);
  await root.press("PageUp");
  expect(await value(page)).toBe(2.5);
  await root.press("PageDown");
  expect(await value(page)).toBe(0.5);
});

test("horizontal reversal mirrors the thumb and keyboard direction", async ({ page }) => {
  await mount(page, { min: "0", max: "100", value: "25", "is-direction-reversed": "" });
  const root = page.locator("#probe .root");
  const box = await root.boundingBox();
  const thumb = await page.locator("#probe .thumb").boundingBox();
  const centre = thumb!.x + thumb!.width / 2;
  expect((centre - box!.x - 9) / 100).toBeCloseTo(0.75, 5);
  await root.press("ArrowRight");
  expect(await value(page)).toBe(24);
});

test("vertical sliders grow upward and reverse to grow downward", async ({ page }) => {
  await mount(
    page,
    { min: "-50", max: "50", value: "0", orientation: "Vertical" },
    { width: 32, height: 118 },
  );
  const root = page.locator("#probe .root");
  await expect(root).toHaveAttribute("aria-orientation", "vertical");
  expect(await root.evaluate((el) => getComputedStyle(el).transform)).toBe(
    "matrix(1, 0, 0, -1, 0, 0)",
  );
  await root.press("ArrowUp");
  expect(await value(page)).toBe(1);
  const box = await root.boundingBox();
  await page.mouse.click(box!.x + 16, box!.y + 9 + 25);
  expect(await value(page)).toBe(25);

  await mount(
    page,
    { min: "-50", max: "50", value: "0", orientation: "Vertical", "is-direction-reversed": "" },
    { width: 32, height: 118 },
  );
  expect(await root.evaluate((el) => getComputedStyle(el).transform)).toBe("none");
  const reversed = await root.boundingBox();
  await page.mouse.click(reversed!.x + 16, reversed!.y + 9 + 25);
  expect(await value(page)).toBe(-25);
  await root.press("ArrowUp");
  expect(await value(page)).toBe(-26);
});

test("the Gallery maps the vertical sample and source defaults", async ({ page }) => {
  await mount(page);
  expect(await page.locator("#probe").evaluate((el: any) => el.max)).toBe(100);
  expect(await page.locator("#probe").evaluate((el: any) => el.smallChange)).toBe(1);
  expect(await page.locator("#probe").evaluate((el: any) => el.largeChange)).toBe(10);

  await page.goto("/index.html?w=1200&h=800&theme=light&page=Slider");
  const slider = page.locator('.sample-frame winui-slider[orientation="vertical"]').first();
  await expect(slider).toBeVisible();
  await expect(slider.locator(".root")).toHaveAttribute("aria-orientation", "vertical");
  expect(await slider.evaluate((el) => getComputedStyle(el).height)).toBe("100px");
  expect(
    await slider
      .locator(".ticks")
      .first()
      .evaluate((el) => getComputedStyle(el).width),
  ).toBe("4px");
});
