import { test, expect, type Page } from "@playwright/test";

async function clipboard(page: Page) {
  await page.evaluate(() => {
    const values: string[] = [];
    Object.defineProperty(window, "copiedText", { value: values, configurable: true });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async (text: string) => values.push(text) },
    });
  });
}

test("TypographyControl renders all nine ramp rows and copies each resource name", async ({
  page,
}) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=Typography");
  const rows = page.locator(".sample-frame .x-typography-control");
  await expect(rows).toHaveCount(9);
  const first = rows.first();
  await expect(first.locator("winui-text-block").nth(0)).toHaveText("Caption");
  await expect(first.locator("winui-text-block").nth(0)).toHaveCSS("font-size", "12px");
  await expect(first.locator("winui-text-block").nth(0)).toHaveCSS("line-height", "16px");
  await expect(first.locator("winui-text-block").nth(1)).toHaveText("Small, Regular");
  await expect(first.locator("winui-text-block").nth(2)).toHaveText("12/16 epx");
  await expect(first.locator("winui-text-block").nth(3)).toHaveText("CaptionTextBlockStyle");
  await expect(first.locator("winui-text-block").nth(3)).toHaveCSS("font-family", /Consolas/);
  await expect(first.locator(".x-grid")).toHaveCSS(
    "grid-template-columns",
    /272px 136px 112px 194px/,
  );
  await expect(first).toHaveCSS("min-height", "68px");
  await expect(rows.nth(8).locator("winui-text-block").first()).toHaveCSS("font-size", "68px");
  await expect(rows.nth(8).locator("winui-text-block").first()).toHaveCSS("font-weight", "600");
  await expect(page.locator('.sample-frame [data-type="TypographyControl"]')).toHaveCount(0);

  await clipboard(page);
  await rows.nth(4).locator(".x-copy-button").click();
  await expect
    .poll(() => page.evaluate(() => (window as any).copiedText))
    .toEqual(["BodyLargeStrongTextBlockStyle"]);
});

test("Typography uses its themed source image and toggles targeted tips on demand", async ({
  page,
}) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=Typography");
  const image = page.locator(".sample-frame img[data-design-header]");
  await expect(image).toHaveAttribute("src", /Typography\.light\.png$/);
  await expect
    .poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth))
    .toBeGreaterThan(0);
  const tips = page.locator(".sample-frame winui-teaching-tip");
  await expect(tips).toHaveCount(5);
  for (let index = 0; index < 5; index += 1) await expect(tips.nth(index)).toBeHidden();

  const firstButton = page.locator('[data-x-name="ShowTypographyButton1"]');
  const firstTip = page.locator('[data-x-name="ShowTypographyInfoTooltip1"]');
  await firstButton.click();
  await expect(firstTip).toBeVisible();
  await expect(firstTip.locator(".heading")).toHaveText("Caption");
  await firstButton.click();
  await expect(firstTip).toBeHidden();
  await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
  await expect(image).toHaveAttribute("src", /Typography\.dark\.png$/);
  await expect
    .poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth))
    .toBeGreaterThan(0);
});

test("Geometry binds three tips and both resource copy buttons", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=Geometry");
  const image = page.locator(".sample-frame img[data-design-header]");
  await expect(image).toHaveAttribute("src", /Geometry\.light\.png$/);
  await expect
    .poll(() => image.evaluate((el: HTMLImageElement) => el.naturalWidth))
    .toBeGreaterThan(0);
  const tips = page.locator(".sample-frame winui-teaching-tip");
  await expect(tips).toHaveCount(3);
  for (let index = 0; index < 3; index += 1) await expect(tips.nth(index)).toBeHidden();
  const button = page.locator('[data-x-name="ShowGeometryButton3"]');
  const tip = page.locator('[data-x-name="ShowGeometryInfoTooltip3"]');
  await button.click();
  await expect(tip).toBeVisible();
  await expect(tip.locator(".heading")).toHaveText("4px");
  await expect(tip.locator(".subtitle")).toHaveText("ControlCornerRadius");
  await button.click();
  await expect(tip).toBeHidden();

  await clipboard(page);
  await page.locator('[data-x-name="CopyControlResourceToClipboardButton"]').click();
  await page.locator('[data-x-name="CopyOverlayResourceToClipboardButton"]').click();
  await expect
    .poll(() => page.evaluate(() => (window as any).copiedText))
    .toEqual(["ControlCornerRadius", "OverlayCornerRadius"]);
});
