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
  // The home page draws everything from the built-in table: no icon set, no manifest fetch.
  expect(fetched).toEqual([]);
});

test("the title bar's pane toggle draws the hamburger without an icon set", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=900&h=800&theme=light");
  await page.waitForFunction(() => customElements.get("winui-tile") !== undefined);
  await page.waitForTimeout(500);
  const toggle = await page.evaluate(() => {
    const bar = document.querySelector("winui-title-bar") as HTMLElement & {
      shadowRoot: ShadowRoot;
    };
    const button = bar.shadowRoot.querySelector(".pane-toggle") as HTMLElement;
    return { path: button.querySelector("svg path")?.getAttribute("d")?.length ?? 0 };
  });
  // GlobalNavButton (E700) is a FontIcon glyph, not a Symbol, so it lives in EXTRA.
  expect(toggle.path).toBeGreaterThan(10);
});
