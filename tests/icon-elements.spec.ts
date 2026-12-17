import { test, expect } from "@playwright/test";

test("BitmapIcon keeps colour and applies the Gallery monochrome mask", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=IconElement");
  const icon = page.locator(".sample-frame .x-bitmap-icon");
  await expect(icon).toHaveCount(1);
  await expect(icon).toBeVisible();
  await expect(icon).toHaveAttribute("data-monochrome", "false");
  await expect(icon.locator("img")).toHaveAttribute("src", /\/Assets\/SampleMedia\/Slices\.png$/);
  expect(await icon.locator("img").evaluate((el) => getComputedStyle(el).visibility)).toBe(
    "visible",
  );
  expect(await icon.evaluate((el) => el.style.maskImage)).toBe("none");
  const box = await icon.boundingBox();
  expect(box?.width).toBeCloseTo(50, 3);
  expect(box?.height).toBeCloseTo(50, 3);

  const toggle = page.locator(".sample-frame winui-checkbox").filter({ hasText: "Monochrome" });
  await toggle.click();
  await expect(icon).toHaveAttribute("data-monochrome", "true");
  expect(await icon.locator("img").evaluate((el) => getComputedStyle(el).visibility)).toBe(
    "hidden",
  );
  expect(await icon.evaluate((el) => el.style.maskImage)).toContain("Slices.png");
  expect(await icon.evaluate((el) => el.style.getPropertyValue("-webkit-mask-image"))).toContain(
    "Slices.png",
  );
  const colours = await icon.evaluate((el) => ({
    foreground: getComputedStyle(el).color,
    background: getComputedStyle(el).backgroundColor,
  }));
  expect(colours.background).toBe(colours.foreground);

  await toggle.click();
  await expect(icon).toHaveAttribute("data-monochrome", "false");
  expect(await icon.locator("img").evaluate((el) => getComputedStyle(el).visibility)).toBe(
    "visible",
  );
});

test("ImageIcon loads package and absolute web sources", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=IconElement", {
    waitUntil: "domcontentloaded",
  });
  const icons = page.locator(".sample-frame img.x-image-icon");
  await expect(icons).toHaveCount(2);
  await expect(icons.first()).toHaveAttribute("src", /\/Assets\/SampleMedia\/Slices\.png$/);
  await expect(icons.nth(1)).toHaveAttribute(
    "src",
    "https://raw.githubusercontent.com/DiemenDesign/LibreICONS/master/svg-color/libre-camera-panorama.svg",
  );
  await expect(icons.nth(1)).toBeVisible();
  expect((await icons.nth(1).boundingBox())?.width).toBeCloseTo(50, 3);
  await expect(page.locator('.sample-frame [data-type="BitmapIcon"]')).toHaveCount(0);
  await expect(page.locator('.sample-frame [data-type="ImageIcon"]')).toHaveCount(0);
});

test("consumed IconSource nodes do not leave unknown placeholders", async ({ page }) => {
  for (const [name, types] of [
    ["AppBarButton", ["BitmapIcon"]],
    ["AppBarToggleButton", ["BitmapIcon"]],
    ["InfoBadge", ["FontIconSource"]],
    ["TeachingTip", ["SymbolIconSource"]],
    ["TabView", ["BitmapIconSource", "SymbolIconSource"]],
    ["TitleBar", ["ImageIconSource"]],
  ] as const) {
    await page.goto("/index.html?w=1200&h=800&theme=light&page=" + name);
    await expect(page.locator(".sample-frame")).toBeVisible();
    for (const type of types) {
      await expect(page.locator(`.sample-frame [data-type="${type}"]`)).toHaveCount(0);
    }
  }
});

test("bitmap AppBarButton and tab images still reach their actual templates", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=AppBarButton");
  const appIcon = page.locator(".sample-frame winui-app-bar-button img.icon").first();
  await expect(appIcon).toHaveAttribute("src", /\/Assets\/SampleMedia\/Slices2\.png$/);

  await page.goto("/index.html?w=1200&h=800&theme=light&page=TabView");
  const tabImages = page.locator(".sample-frame winui-tab-view img.tab-icon");
  await expect(tabImages).toHaveCount(3);
  await expect(tabImages.first()).toHaveAttribute("src", /\/Assets\/SampleMedia\/cmd\.png$/);
});
