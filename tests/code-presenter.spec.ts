import { test, expect } from "@playwright/test";

test("SampleCodePresenter displays and copies the exact XAML", async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).copied = [];
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: async (text: string) => {
          (window as any).copied.push(text);
        },
      },
    });
  });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=Color");
  const presenter = page.locator(".sample-frame .x-code-presenter");
  await expect(presenter).toHaveCount(1);
  const code = '<TextBlock Text="..." Foreground="{ThemeResource TextFillColorPrimaryBrush}" />';
  await expect(presenter.locator("pre")).toHaveText(code);
  await expect(presenter.locator("winui-button")).toHaveCount(0);
  await expect(page.locator('.sample-frame [data-type="SampleCodePresenter"]')).toHaveCount(0);
  await expect(page.locator('.sample-frame [data-type="String"]')).toHaveCount(0);
  await expect(page.locator('.sample-frame [data-type="Double"]')).toHaveCount(0);
});

test("Chart SampleCodePresenter copies its resource markup", async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).copied = [];
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async (text: string) => (window as any).copied.push(text) },
    });
  });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=Chart");
  const presenter = page.locator(".sample-frame .x-code-presenter");
  await expect(presenter).toHaveCount(1);
  await expect(presenter.locator("pre")).toContainText("<Application.Resources>");
  await expect(presenter.locator("pre")).toContainText("<XamlChartsResources");
  await presenter.locator("winui-button").click();
  expect(await page.evaluate(() => (window as any).copied[0])).toContain(
    'xmlns="using:Microsoft.UI.Xaml.Controls.Charts"',
  );
});

test("CopyButton announces CopiedMessage and plays the source timelines", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=Iconography");
  const button = page.locator('[data-x-name="CopyGlyphButton"]');
  await expect(button).toHaveCount(1);
  await button.evaluate((el) => {
    for (let parent = el; parent; parent = parent.parentElement) parent.hidden = false;
  });
  await expect(button).toBeVisible();
  await button.click();
  await expect(button).toHaveAttribute("aria-label", "Glyph copied");
  const timings = await button.evaluate((el) =>
    el.getAnimations({ subtree: true }).map((animation) => ({
      duration: (animation.effect as KeyframeEffect).getTiming().duration,
      iterations: (animation.effect as KeyframeEffect).getTiming().iterations,
    })),
  );
  expect(timings).toEqual(
    expect.arrayContaining([
      { duration: 1433, iterations: 1 },
      { duration: 1300, iterations: 1 },
    ]),
  );
  await expect(page.locator('.sample-frame [data-type="CopyButton"]')).toHaveCount(0);
});
