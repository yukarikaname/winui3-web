import { test, expect } from "@playwright/test";
import { ease } from "../demo/easing.js";

const EASINGS = [
  "BackEase",
  "BounceEase",
  "CircleEase",
  "CubicEase",
  "ElasticEase",
  "ExponentialEase",
  "PowerEase",
  "QuadraticEase",
  "QuarticEase",
  "QuinticEase",
  "SineEase",
];

test("the easing port keeps the framework's endpoints and curves", () => {
  // Every curve starts at 0 and ends at 1 in every mode -- the mirror and half-and-half
  // maps of CEasingFunctionImpl::Ease preserve the endpoints.
  for (const name of EASINGS) {
    for (const mode of ["easeIn", "easeOut", "easeInOut"] as const) {
      expect(ease(name, mode, 0)).toBeCloseTo(0, 5);
      expect(ease(name, mode, 1)).toBeCloseTo(1, 5);
    }
  }
  // Interior values against the source formulas: quadratic t^2, mirrored and halved.
  expect(ease("QuadraticEase", "easeIn", 0.5)).toBeCloseTo(0.25);
  expect(ease("QuadraticEase", "easeOut", 0.5)).toBeCloseTo(0.75);
  expect(ease("QuadraticEase", "easeInOut", 0.25)).toBeCloseTo(0.125);
  expect(ease("QuadraticEase", "easeInOut", 0.75)).toBeCloseTo(0.875);
  // SineEase: 1 - sin((1-t) * PI/2).
  expect(ease("SineEase", "easeIn", 0.5)).toBeCloseTo(1 - Math.sin(0.5 * (Math.PI / 2)));
  // ExponentialEase with the default exponent 2: (e^(2t) - 1) / (e^2 - 1).
  expect(ease("ExponentialEase", "easeIn", 0.5)).toBeCloseTo((Math.exp(1) - 1) / (Math.exp(2) - 1));
});

test("the EasingFunction page's combo lists the easings and animates with one", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=EasingFunction");
  const combo = page.locator('[data-x-name="EasingComboBox"]');
  // EasingFunctionPage.xaml.cs:24-36 -- eleven easing types, SelectedIndex 0 is BackEase.
  await expect(combo.locator("winui-combo-box-item")).toHaveCount(11, { timeout: 10_000 });
  await expect.poll(() => combo.evaluate((el: any) => el.selectedValue)).toBe("BackEase");

  // Button4_Click animates the rectangle 0 -> 200 over 500ms with the checked mode.
  const example = page.locator('[data-x-name="Example4"]');
  const shape = example.locator(".x-shape");
  await example.locator("winui-button").click();
  await expect
    .poll(
      async () => {
        const translate = await shape.evaluate((el) => {
          const match = /matrix\(1, 0, 0, 1, (-?[\d.]+),/.exec(getComputedStyle(el).transform);
          return match ? Number(match[1]) : NaN;
        });
        return Math.round(translate);
      },
      { timeout: 5_000 },
    )
    .toBe(200);
});
