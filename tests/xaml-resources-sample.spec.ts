import { test, expect, type Page } from "@playwright/test";

/* XamlResourcesPage.xaml.cs:15-22 -- the constructor paints two contrasting borders:
   the one-time lookup keeps the value it read at load, the theme-resource binding
   follows the theme switch. The dump carries neither border's brush, so without the
   binder the page showed two empty boxes. */

async function open(page: Page) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=XamlResources");
  await page.waitForSelector(".sample-frame");
}

test("the one-time lookup keeps its brush while the binding follows the theme", async ({
  page,
}) => {
  await open(page);
  const oneTime = page.locator('[data-x-name="OneTimeLookupBorder"]');
  const bound = page.locator('[data-x-name="ThemeResourceBindingBorder"]');
  const oneTimeText = page.locator('[data-x-name="OneTimeLookupText"]');
  const boundText = page.locator('[data-x-name="ThemeResourceBindingText"]');

  /* Light: both borders wear the light accent, both texts the on-accent white. */
  await expect(oneTime).toHaveCSS("background-color", "rgb(0, 103, 192)");
  await expect(bound).toHaveCSS("background-color", "rgb(0, 103, 192)");
  await expect(oneTimeText).toHaveCSS("color", "rgb(255, 255, 255)");
  await expect(boundText).toHaveCSS("color", "rgb(255, 255, 255)");

  await page.locator('winui-button[aria-label="Toggle theme"]').click();

  /* The binding moves to the dark accent and its text to the dark on-accent black;
     the one-time lookup keeps the light values it read at load -- the stale pair the
     page's caption describes. */
  await expect(bound).toHaveCSS("background-color", "rgb(76, 194, 255)");
  await expect(oneTime).toHaveCSS("background-color", "rgb(0, 103, 192)");
  await expect(boundText).toHaveCSS("color", "rgb(0, 0, 0)");
  await expect(oneTimeText).toHaveCSS("color", "rgb(255, 255, 255)");
});
