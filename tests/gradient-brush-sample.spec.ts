import { test, expect, type Page } from "@playwright/test";

/* The dump keeps the gradient brushes as nodes with their stops -- the
   RadialGradientBrush page's rectangle fills with a RadialGradientBrush
   (RadialGradientBrushPage.xaml:28-39, Yellow to Blue), the ImplicitTransition
   page's with a LinearGradientBrush (ImplicitTransitionPage.xaml:60-65, LightGray
   into the theme accent). The renderer turns both into CSS gradients. */

async function open(page: Page, name: string) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto(`/index.html?w=1200&h=800&theme=light&page=${name}`);
  await page.waitForSelector(".sample-frame");
}

test("the RadialGradientBrush page fills its rectangle yellow into blue", async ({ page }) => {
  await open(page, "RadialGradientBrush");
  const shape = page.locator('.sample-frame .x-shape[style*="radial-gradient"]').first();
  /* Center 0.25,0.25 with GradientOrigin 0.5,0.25 and radii 0.5: the gradient
     radiates from the origin with the brush's ellipse sizes. */
  await expect(shape).toHaveCSS(
    "background-image",
    /radial-gradient\(50(\.0)?% 50(\.0)?% at 50(\.0)?% 25(\.0)?%/,
  );
  await expect(shape).toHaveCSS("background-image", /rgb\(255, 255, 0\) 0%, rgb\(0, 0, 255\) 100%/);
});

test("the ImplicitTransition rectangle runs light-gray into the accent", async ({ page }) => {
  await open(page, "ImplicitTransition");
  const shape = page.locator('.sample-frame .x-shape[style*="linear-gradient"]').first();
  /* StartPoint 0.5,0 to EndPoint 0.5,1 is 180deg; the computed style drops the
     angle because 180deg is the default direction, so the inline style carries it. */
  await expect(shape).toHaveAttribute(
    "style",
    /linear-gradient\(180(\.0)?deg, #D3D3D3FF 0%, var\(--winui-accent\) 100%\)/,
  );
  await expect(shape).toHaveCSS(
    "background-image",
    /rgb\(211, 211, 211\) 0%, rgb\(0, 103, 192\) 100%/,
  );
});
