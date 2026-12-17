import { test, expect, type Page } from "@playwright/test";

async function open(page: Page) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=Iconography");
  const view = page.locator('[data-x-name="IconsItemsView"]');
  await expect(view).toHaveAttribute("data-count", "1574");
  await expect(page.locator('[data-x-name="SVGCodePresenter"]')).toHaveAttribute(
    "data-svg-state",
    "ready",
  );
  return view;
}

async function search(page: Page, value: string) {
  await page.locator('[data-x-name="IconsAutoSuggestBox"] input').fill(value);
}

test("loads all 1574 icons and renders the initial selection, Tags and code", async ({ page }) => {
  const view = await open(page);
  await expect(view.locator("winui-list-view-item")).toHaveCount(1574);
  await expect(view.locator("winui-list-view-item[selected]")).toHaveCount(1);
  await expect(view.locator("winui-list-view-item").first()).toHaveAttribute(
    "aria-label",
    "GlobalNavButton",
  );
  await expect(page.locator('[data-x-name="SidePanel"]')).toBeVisible();
  await expect(page.locator('[data-x-name="SidePanel"]')).toHaveAttribute(
    "data-selected",
    "GlobalNavButton",
  );
  await expect(page.locator('[data-x-name="XAMLCodePresenterFont"] pre')).toHaveText(
    '<FontIcon Glyph="&#xE700;" />',
  );
  await expect(page.locator('[data-x-name="CSharpCodePresenterFont"] pre')).toHaveText(
    'FontIcon icon = new FontIcon();\nicon.Glyph = "\\uE700";',
  );
  const unnamed = page.locator('[data-x-name="SidePanel"] .x-code-presenter');
  await expect(unnamed.nth(0).locator("pre")).toHaveText("GlobalNavButton");
  await expect(unnamed.nth(1).locator("pre")).toHaveText("&#xE700;");
  await expect(unnamed.nth(2).locator("pre")).toHaveText("\\uE700");
  await expect(page.locator('[data-x-name="XAMLCodePresenterSymbol"]')).toBeHidden();
  await expect(page.locator('[data-x-name="CSharpCodePresenterSymbol"]')).toBeHidden();
  const tags = page.locator('[data-x-name="TagsItemsView"]');
  await expect(tags.locator("winui-list-view-item")).toHaveCount(5);
  await expect(tags.locator("winui-list-view-item").first()).toHaveText("menu");
  await expect(page.locator('[data-x-name="NoTagsTextBlock"]')).toHaveCount(0);
  await expect(page.locator('[data-x-name="SvgActionsButton"]')).toBeEnabled();
  await expect(
    page.locator('.sample-frame [data-type="EmptyCollectionToObjectConverter"]'),
  ).toHaveCount(0);
  const converted = await page.evaluate(async () => {
    const { emptyCollectionToObject } = await import("/demo/iconography.ts");
    return [
      emptyCollectionToObject([], false, true),
      emptyCollectionToObject(["tag"], false, true),
    ];
  });
  expect(converted).toEqual([false, true]);
});

test("filters by code, name and every search word, then restores the full list", async ({
  page,
}) => {
  const view = await open(page);
  const selected = page.locator('[data-x-name="SidePanel"]');
  await search(page, "wifi");
  await expect(view).toHaveAttribute("data-count", "46");
  await expect(selected).toHaveAttribute("data-selected", "Wifi");
  await expect(page.locator(".x-icon-announcer")).toHaveText("46 icons found.");
  await search(page, "network wireless");
  await expect(view).toHaveAttribute("data-count", "12");
  await expect(selected).toHaveAttribute("data-selected", "Wifi");
  await search(page, "E700");
  await expect(view).toHaveAttribute("data-count", "1");
  await expect(selected).toHaveAttribute("data-selected", "GlobalNavButton");
  await search(page, "not-a-real-icon");
  await expect(view).toHaveAttribute("data-count", "0");
  await expect(view.locator("winui-list-view-item")).toHaveCount(0);
  await expect(page.locator(".x-icon-announcer")).toHaveText("No icons found.");
  await expect(selected).toHaveAttribute("data-selected", "GlobalNavButton");
  await search(page, "");
  await expect(view).toHaveAttribute("data-count", "1574");
  await expect(selected).toHaveAttribute("data-selected", "GlobalNavButton");
});

test("selection updates Symbol code and a tag click starts a new search", async ({ page }) => {
  const view = await open(page);
  await search(page, "E8FB");
  await expect(view).toHaveAttribute("data-count", "1");
  await expect(page.locator('[data-x-name="SidePanel"]')).toHaveAttribute(
    "data-selected",
    "Accept",
  );
  await expect(page.locator('[data-x-name="XAMLCodePresenterSymbol"]')).toBeVisible();
  await expect(page.locator('[data-x-name="XAMLCodePresenterSymbol"] pre')).toHaveText(
    '<SymbolIcon Symbol="Accept" />',
  );
  await expect(page.locator('[data-x-name="CSharpCodePresenterSymbol"] pre')).toHaveText(
    "SymbolIcon icon = new SymbolIcon();\nicon.Symbol = Symbol.Accept;",
  );
  const agree = page
    .locator('[data-x-name="TagsItemsView"] winui-list-view-item')
    .filter({ hasText: "agree" });
  await expect(agree).toHaveCount(1);
  await agree.click();
  await expect(page.locator('[data-x-name="IconsAutoSuggestBox"] input')).toHaveValue("agree");
  await expect(view).toHaveAttribute("data-count", "4");
  await expect(page.locator('[data-x-name="SidePanel"]')).toHaveAttribute("data-selected", "Like");
});

test("copies and downloads SVG, and disables export for a glyph without an outline", async ({
  page,
}) => {
  await open(page);
  await page.evaluate(() => {
    const values: string[] = [];
    Object.defineProperty(window, "copiedText", { value: values, configurable: true });
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: async (text: string) => values.push(text) },
    });
  });
  const actions = page.locator('[data-x-name="SvgActionsButton"]');
  await actions.click();
  await page
    .locator("body > winui-menu-flyout:not([hidden]) winui-menu-flyout-item")
    .filter({ hasText: "Copy SVG" })
    .click();
  await expect.poll(() => page.evaluate(() => (window as any).copiedText.length)).toBe(1);
  const svg = await page.evaluate(() => (window as any).copiedText[0]);
  expect(svg).toContain('<svg width="32" height="32"');
  expect(svg).toContain("currentColor");

  await actions.click();
  const downloaded = page.waitForEvent("download");
  await page
    .locator("body > winui-menu-flyout:not([hidden]) winui-menu-flyout-item")
    .filter({ hasText: "Save SVG..." })
    .click();
  expect((await downloaded).suggestedFilename()).toBe("GlobalNavButton.svg");

  await search(page, "PhotoCollection");
  await expect(page.locator('[data-x-name="SidePanel"]')).toHaveAttribute(
    "data-selected",
    "PhotoCollection",
  );
  await expect(page.locator('[data-x-name="SVGCodePresenter"]')).toHaveAttribute(
    "data-svg-state",
    "missing",
  );
  await expect(page.locator('[data-x-name="SVGCodePresenter"] pre')).toContainText(
    "This icon has no outline to export",
  );
  await expect(actions).toBeDisabled();
});
