import { test, expect, type Page } from "@playwright/test";

/* The dump drops ResourceDictionary values; the builder tags the references that survive
   and the resource-refs binder resolves them per theme from the gallery's own definitions
   (SpacingPage.xaml:27-32, XamlResourcesPage.xaml:176-192). */

async function open(page: Page, name: string) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto(`/index.html?w=1200&h=800&theme=light&page=${name}`);
  await page.waitForSelector(".sample-frame");
}

const loaded = (page: Page, selector: string) =>
  page
    .locator(selector)
    .evaluateAll((imgs) => imgs.every((img) => img.complete && img.naturalWidth > 0));

test("the Spacing page resolves its themed design images", async ({ page }) => {
  await open(page, "Spacing");
  const refs = page.locator(".sample-frame img[data-resource-ref]");
  await expect(refs).toHaveCount(2);
  await expect.poll(async () => loaded(page, ".sample-frame img[data-resource-ref]")).toBe(true);
  await expect(refs.first()).toHaveAttribute("src", /Cards\.light\.png/);

  await page.locator('winui-button[aria-label="Toggle theme"]').click();
  await expect(refs.first()).toHaveAttribute("src", /Cards\.dark\.png/);
  await expect.poll(async () => loaded(page, ".sample-frame img[data-resource-ref]")).toBe(true);
});

test("a page opened in-app resolves its references too", async ({ page }) => {
  /* Every other test here deep-links with ?page=; the demo navigates in-app, and the
     URL keeps no ?page= once the shell has loaded. The binders take the page name from
     the render, not the query -- XamlResources reached through the nav must resolve the
     same way, or the Spacing images and mixed-text sentences stay stripped. */
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light");
  await page.waitForSelector("winui-navigation-item");
  await page.evaluate(() => {
    const item = [...document.querySelectorAll("winui-navigation-item")].find(
      (node) => (node as HTMLElement & { value: string }).value === "XamlResources",
    ) as HTMLElement & { shadowRoot: ShadowRoot };
    item.shadowRoot.querySelector<HTMLButtonElement>("button")!.click();
  });
  await page.waitForSelector(".sample-frame");
  const card = page.locator(".sample-frame .x-example-card").nth(2);
  const text = card.locator('[data-resource-ref="ThemeString"]');
  await expect(text).toHaveText("Light theme");
  const panelBg = () =>
    card.evaluate((el) => {
      const t = el.querySelector('[data-resource-ref="ThemeString"]');
      return t?.parentElement ? getComputedStyle(t.parentElement).backgroundColor : "";
    });
  await expect.poll(panelBg).toBe("rgb(238, 238, 238)");
});

test("the XamlResources theme-resource example follows the theme switch", async ({ page }) => {
  await open(page, "XamlResources");
  const card = page.locator(".sample-frame .x-example-card").nth(2);
  const text = card.locator('[data-resource-ref="ThemeString"]');
  const image = card.locator("img[data-resource-ref]");
  await expect(text).toHaveText("Light theme");
  await expect(image).toHaveAttribute("src", /Light_Image\.png/);
  /* The BackgroundBrush panel is the ThemeString text's parent StackPanel. */
  const panelBg = () =>
    card.evaluate((el) => {
      const text = el.querySelector('[data-resource-ref="ThemeString"]');
      return text?.parentElement ? getComputedStyle(text.parentElement).backgroundColor : "";
    });
  await expect.poll(panelBg).toBe("rgb(238, 238, 238)");

  await page.locator('winui-button[aria-label="Toggle theme"]').click();
  await expect(text).toHaveText("Dark theme");
  await expect(image).toHaveAttribute("src", /Dark_Image\.png/);
  await expect.poll(panelBg).toBe("rgb(51, 51, 51)");
  await expect(text).toHaveCSS("color", "rgb(238, 238, 238)");
});
