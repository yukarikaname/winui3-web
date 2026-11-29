import { test, expect } from "@playwright/test";

test("the pane draws its glyphs from the built-in table, not a fetched set", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  const fetched: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes("/iconset/")) fetched.push(request.url());
  });
  await page.goto("/index.html?w=1200&h=800&theme=light");
  await page.waitForFunction(() => customElements.get("winui-tile") !== undefined);
  await page.waitForTimeout(600);
  const pane = await page.evaluate(() => {
    const item = document.querySelector("winui-navigation-item") as HTMLElement & {
      shadowRoot: ShadowRoot;
    };
    const icon = item.shadowRoot.querySelector(".icon svg path") as SVGPathElement | null;
    return { set: item.getAttribute("icon-set"), path: icon?.getAttribute("d")?.length ?? 0 };
  });
  // The pane's glyphs live in the library's Segoe table, so no attribute points at the set.
  expect(pane.set).toBeNull();
  expect(pane.path).toBeGreaterThan(10);
  // Only the title bar's Chrome* glyphs still need the generated set.
  expect(fetched.filter((url) => url.endsWith("manifest.json")).length).toBeLessThanOrEqual(1);
});
