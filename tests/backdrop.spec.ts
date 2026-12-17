import { test, expect } from "@playwright/test";

test("SystemBackdropElement switches Acrylic, Mica and Mica Alt", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=SystemBackdropElement");
  const host = page.locator('[data-x-name="DynamicBackdropHost"]');
  await expect(host).toBeVisible();
  await expect(host).toHaveAttribute("kind", "acrylic");
  await expect(host).toHaveClass(/winui-material--grain/);
  expect(await host.evaluate((el) => getComputedStyle(el).borderRadius)).toBe("8px");
  const combo = page.locator('[data-x-name="BackdropTypeComboBox"]');
  const select = async (text: string) => {
    await combo.locator("button.root").click();
    await combo.getByRole("option", { name: text, exact: true }).click();
  };
  await select("Mica");
  await expect(host).toHaveAttribute("kind", "mica");
  await expect(host).not.toHaveClass(/winui-material--grain/);
  expect(await host.evaluate((el) => getComputedStyle(el, "::before").mixBlendMode)).toBe(
    "luminosity",
  );
  await select("Mica Alt");
  await expect(host).toHaveAttribute("kind", "mica-alt");
  await select("Acrylic");
  await expect(host).toHaveAttribute("kind", "acrylic");
  await expect(page.locator('.sample-frame [data-type="SystemBackdropElement"]')).toHaveCount(0);
  await expect(page.locator('.sample-frame [data-type="DesktopAcrylicBackdrop"]')).toHaveCount(0);
});

test("CornerRadiusSlider updates the material's rounded clip", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=SystemBackdropElement");
  const host = page.locator('[data-x-name="DynamicBackdropHost"]');
  const slider = page.locator('[data-x-name="CornerRadiusSlider"] .root');
  await slider.scrollIntoViewIfNeeded();
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  expect(await host.evaluate((el) => getComputedStyle(el).borderRadius)).toBe("9px");
  expect(await host.evaluate((el) => getComputedStyle(el, "::before").borderRadius)).toBe("9px");
});
