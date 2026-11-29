import { test, expect, type Page } from "@playwright/test";

async function ready(page: Page) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light");
  await page.waitForFunction(() => customElements.get("winui-auto-suggest-box") !== undefined);
  // The suggestions read the catalogue, which the demo fetches before it builds the home cards.
  await page.waitForSelector(".sample");
}

const box = (page: Page) => page.locator("winui-auto-suggest-box input");
const options = (page: Page) => page.locator("winui-auto-suggest-box .option");

test("the title bar search suggests the matching samples", async ({ page }) => {
  await ready(page);
  await box(page).fill("split");
  // Prefix matches come first, then the rest by title, as the Gallery orders its ItemsSource.
  await expect(options(page)).toHaveText(["SplitButton", "SplitView", "ToggleSplitButton"]);

  await box(page).fill("zzzz");
  await expect(options(page)).toHaveText(["No results found"]);
});

test("the suggestion list is acrylic and enters with the popup transition", async ({ page }) => {
  await ready(page);
  await box(page).fill("split");
  await expect(options(page).first()).toBeVisible();
  const list = await page.evaluate(() => {
    const host = document.getElementById("search") as HTMLElement & { shadowRoot: ShadowRoot };
    const node = host.shadowRoot.querySelector(".list") as HTMLElement;
    const style = getComputedStyle(node);
    const animation = node.getAnimations()[0];
    return {
      blur: style.backdropFilter,
      background: style.backgroundColor,
      duration: animation ? (animation.effect as KeyframeEffect)?.getTiming().duration : null,
    };
  });
  expect(list.blur).toContain("blur(30px)");
  expect(list.background).not.toBe("rgba(0, 0, 0, 0)");
  expect(list.duration).toBe(250);
});

test("arrow keys and enter open the highlighted sample", async ({ page }) => {
  await ready(page);
  await box(page).fill("combo");
  await expect(options(page).first()).toHaveText("ComboBox");
  await box(page).press("ArrowDown");
  await box(page).press("Enter");
  await expect(page.locator(".page-view:not([hidden]) h1")).toHaveText("ComboBox");
});

test("enter on typed text opens the search results page", async ({ page }) => {
  await ready(page);
  await box(page).fill("data binding");
  await box(page).press("Enter");
  await expect(page.locator(".page-view:not([hidden]) .search-results")).toBeVisible();
  // SearchResultsPage shows "All (n)" plus one filter per matching group.
  const filters = page.locator(
    ".page-view:not([hidden]) winui-selector-bar, .page-view:not([hidden]) .search-filters",
  );
  await expect(filters.first()).toBeVisible();
  await expect(
    page.locator(".page-view:not([hidden]) .search-filters winui-navigation-item"),
  ).toHaveCount(2);
  await expect(
    page.locator(".page-view:not([hidden]) .search-filters winui-navigation-item").first(),
  ).toHaveText(/All \(\d+\)/);
});

test("ctrl+f focuses the title bar search", async ({ page }) => {
  await ready(page);
  await page.keyboard.press("Control+f");
  const focused = await page.evaluate(() => {
    const host = document.getElementById("search") as HTMLElement & { shadowRoot: ShadowRoot };
    return host.shadowRoot.activeElement?.tagName ?? null;
  });
  expect(focused).toBe("INPUT");
});

test("?page= opens a sample page directly", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ComboBox");
  await expect(page.locator(".page-view:not([hidden]) h1")).toHaveText("ComboBox");
});
