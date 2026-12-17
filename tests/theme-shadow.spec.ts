import { test, expect } from "@playwright/test";

test("ThemeShadow registers its receiver and paints the Z=32 Fluent ramp", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ThemeShadow");
  const caster = page.locator('[data-x-name="ShadowRect"]');
  const receiver = page.locator('[data-x-name="ShadowCastGrid"]');
  await expect(caster).toHaveAttribute("data-translation-z", "32");
  await expect(caster).toHaveAttribute("data-theme-shadow", "");
  await expect(receiver).toHaveAttribute("data-shadow-receivers", "shadow");
  await expect(caster).toHaveCSS("border-radius", "8px");
  expect(await caster.evaluate((el) => el.style.transform)).toBe("translateZ(32px)");
  const shadow = await caster.evaluate((el) => getComputedStyle(el).boxShadow);
  expect(shadow).toContain("0px 0px 8px");
  expect(shadow).toContain("0px 16px 32px");
  expect(shadow).toContain("rgba(0, 0, 0, 0.12)");
  expect(shadow).toContain("rgba(0, 0, 0, 0.14)");
  await expect(page.locator('.sample-frame [data-type="ThemeShadow"]')).toHaveCount(0);
});

test("the slider continuously updates Z, blur and dark-theme shadow colors", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ThemeShadow");
  const caster = page.locator('[data-x-name="ShadowRect"]');
  const slider = page.locator('[data-x-name="TranslationSliderInApp"] .root');
  await slider.scrollIntoViewIfNeeded();
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect(caster).toHaveAttribute("data-translation-z", "33");
  expect(await caster.evaluate((el) => getComputedStyle(el).boxShadow)).toContain(
    "0px 16.5px 33px",
  );
  await page.keyboard.press("Home");
  await expect(caster).toHaveAttribute("data-translation-z", "0");
  expect(await caster.evaluate((el) => getComputedStyle(el).boxShadow)).toContain("0px 0px 2px");
  await page.keyboard.press("End");
  await expect(caster).toHaveAttribute("data-translation-z", "64");
  expect(await caster.evaluate((el) => getComputedStyle(el).boxShadow)).toContain("0px 32px 64px");
  await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
  const dark = await caster.evaluate((el) => getComputedStyle(el).boxShadow);
  expect(dark).toContain("rgba(0, 0, 0, 0.24)");
  expect(dark).toContain("rgba(0, 0, 0, 0.28)");
});
