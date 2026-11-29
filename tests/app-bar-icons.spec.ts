import { test, expect } from "@playwright/test";

test("AppBarToggleButton keeps the icon the sample gives it", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=AppBarToggleButton");
  await page.waitForSelector(".sample-frame winui-app-bar-toggle-button");
  await page.waitForTimeout(500);
  const icons = await page.evaluate(() =>
    [...document.querySelectorAll(".sample-frame winui-app-bar-toggle-button")].map((host) => {
      const root = (host as HTMLElement).shadowRoot!;
      const path = root.querySelector(".icon svg path");
      const glyph = root.querySelector(".icon.glyph");
      const img = root.querySelector("img.icon") as HTMLImageElement | null;
      return {
        path: path?.getAttribute("d")?.length ?? 0,
        glyph: glyph?.textContent ?? "",
        src: img?.getAttribute("src") ?? "",
      };
    }),
  );
  // Symbol icon E8B1 (Shuffle), BitmapIcon Slices2.png, and the FontIcon Σ.
  expect(icons.some((icon) => icon.path > 10)).toBe(true);
  expect(icons.some((icon) => icon.src.includes("Slices2.png"))).toBe(true);
  expect(icons.some((icon) => icon.glyph === "Σ")).toBe(true);
});
