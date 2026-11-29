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

/** SearchResultsPage.xaml.cs:108-113 names the panel's text after the query. */
async function noResults(page: Page) {
  await ready(page);
  await box(page).fill("zzzz");
  await expect(options(page)).toHaveText(["No results found"]);
  await box(page).press("Enter");
  await expect(page.locator(".page-view:not([hidden]) .no-results")).toBeVisible();
}

test("the no-results picture follows the app theme, not the colour scheme", async ({ page }) => {
  await noResults(page);
  const picture = page.locator(".page-view:not([hidden]) .no-results img");
  await expect(picture).toHaveAttribute("src", "/assets/NoResults.light.webp");

  // SearchResultsPage.xaml:16-21 maps Default to the dark asset and Light to the light one, so
  // switching RequestedTheme swaps the file without a reload.
  await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
  await expect(picture).toHaveAttribute("src", "/assets/NoResults.dark.webp");
  await page.evaluate(() => (document.documentElement.dataset.theme = "light"));
  await expect(picture).toHaveAttribute("src", "/assets/NoResults.light.webp");

  // A dark system setting only applies while the app leaves the theme unset.
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(picture).toHaveAttribute("src", "/assets/NoResults.light.webp");
  await page.evaluate(() => delete document.documentElement.dataset.theme);
  await expect(picture).toHaveAttribute("src", "/assets/NoResults.dark.webp");
});

test("the no-results panel is centred in the page area", async ({ page }) => {
  await noResults(page);
  // The page arrival translates the section; measure it at rest.
  await page.waitForFunction(() => {
    const section = document.querySelector(".page-view:not([hidden])") as HTMLElement;
    return section.getAnimations().every((animation) => animation.playState === "finished");
  });
  const centred = await page.evaluate(() => {
    const panel = document.querySelector(".page-view:not([hidden]) .no-results") as HTMLElement;
    const area = document.querySelector(".page") as HTMLElement;
    const panelBox = panel.getBoundingClientRect();
    const areaBox = area.getBoundingClientRect();
    return {
      panel: (panelBox.top + panelBox.bottom) / 2,
      area: (areaBox.top + areaBox.bottom) / 2,
    };
  });
  // SearchResultsPage.xaml:55-58 is a StackPanel with VerticalAlignment="Center".
  expect(Math.abs(centred.panel - centred.area)).toBeLessThanOrEqual(2);
});

test("the search tips are an InfoBar with its lightbulb and an accent pill button", async ({
  page,
}) => {
  await noResults(page);
  await page.waitForFunction(() => {
    const bar = document.querySelector(".page-view:not([hidden]) .search-tips");
    return !!bar?.querySelector("winui-icon")?.shadowRoot?.querySelector("svg");
  });

  const info = await page.evaluate(() => {
    const panel = document.querySelector(".page-view:not([hidden]) .no-results") as HTMLElement;
    const bar = panel.querySelector(".search-tips") as HTMLElement;
    const style = getComputedStyle(bar);
    const icon = bar.querySelector("winui-icon") as HTMLElement;
    const iconStyle = getComputedStyle(icon);
    const title = bar.querySelector("strong") as HTMLElement;
    const titleStyle = getComputedStyle(title);
    const button = panel.querySelector("winui-button") as HTMLElement;
    const buttonStyle = getComputedStyle(button);
    const buttonIcon = button.querySelector("winui-icon") as HTMLElement;

    // Compare against the token itself so a palette change does not break the assertion.
    const probe = document.createElement("div");
    probe.style.background = "var(--winui-attention-background)";
    probe.style.color = "var(--winui-accent)";
    document.body.append(probe);
    const probeStyle = getComputedStyle(probe);
    const tokens = {
      attention: probeStyle.backgroundColor,
      accent: probeStyle.color,
    };
    probe.remove();

    return {
      tokens,
      bar: {
        background: style.backgroundColor,
        radius: style.borderRadius,
        minHeight: style.minHeight,
        paddingLeft: style.paddingLeft,
        paddingTop: style.paddingTop,
        maxWidth: style.maxWidth,
      },
      icon: {
        width: iconStyle.width,
        height: iconStyle.height,
        marginRight: iconStyle.marginRight,
        color: iconStyle.color,
      },
      title: {
        text: title.textContent,
        size: titleStyle.fontSize,
        weight: titleStyle.fontWeight,
        color: titleStyle.color,
      },
      bullets: [...bar.querySelectorAll("p")].map((entry) => entry.textContent),
      button: {
        text: button.textContent?.trim(),
        background: buttonStyle.backgroundColor,
        radius: buttonStyle.borderRadius,
        padding: buttonStyle.padding,
        marginTop: buttonStyle.marginTop,
        icon: getComputedStyle(buttonIcon).width,
        iconMargin: getComputedStyle(buttonIcon).marginRight,
      },
    };
  });

  // InfoBar.xaml:94-113 supplies these: informational fill, ControlCornerRadius, InfoBarMinHeight
  // 48, InfoBarContentRootPadding 16,0,0,0, a 16px icon with InfoBarIconMargin 0,16,14,16.
  expect(info.bar.background).toBe(info.tokens.attention);
  expect(info.bar.radius).toBe("4px");
  expect(info.bar.minHeight).toBe("48px");
  expect(info.bar.paddingLeft).toBe("16px");
  expect(info.bar.paddingTop).toBe("0px");
  expect(info.bar.maxWidth).toBe("500px");
  expect(info.icon).toEqual({
    width: "16px",
    height: "16px",
    marginRight: "14px",
    color: info.tokens.accent,
  });
  expect(info.title).toEqual({
    text: "Search tips",
    size: "14px",
    weight: "600",
    color: info.tokens.accent,
  });
  expect(info.bullets).toEqual([
    "\u2022 Search by sample name, for example, Button.",
    "\u2022 Search by concept, for example, Data binding.",
    "\u2022 Search by keyword, for example, Animation.",
  ]);
  // SearchResultsPage.xaml:99-118: AccentButtonStyle, CornerRadius 20, Padding 15,9,15,10,
  // Margin 0,12,0,0, a 14px F0E2 glyph and an 8px gap.
  expect(info.button).toEqual({
    text: "View all samples",
    background: info.tokens.accent,
    radius: "20px",
    padding: "9px 15px 10px",
    marginTop: "12px",
    icon: "14px",
    iconMargin: "8px",
  });

  await page.locator(".page-view:not([hidden]) .no-results winui-button").click();
  await expect(page.locator(".page-view:not([hidden]) h1")).toHaveText("All");
});

test("the query button appears only when QueryIcon is set", async ({ page }) => {
  await ready(page);
  // MainWindow.xaml:51 gives controlsSearchBox QueryIcon="Find", so the field shows the button.
  await expect(page.locator("winui-auto-suggest-box .query")).toHaveCount(1);
  await page.evaluate(() => document.getElementById("search")?.removeAttribute("query-icon"));
  await expect(page.locator("winui-auto-suggest-box .query")).toHaveCount(0);
  await page.evaluate(() =>
    document.getElementById("search")?.setAttribute("query-icon", "Search"),
  );
  await expect(page.locator("winui-auto-suggest-box .query")).toHaveCount(1);
});

test("the suggestion list hangs from the field and its rows are ListViewItems", async ({
  page,
}) => {
  await ready(page);
  await box(page).fill("a");
  await expect(options(page).first()).toBeVisible();
  // Measure once the popup transition has settled, not while it still translates the list.
  await page.waitForFunction(() => {
    const host = document.getElementById("search") as HTMLElement & { shadowRoot: ShadowRoot };
    const node = host.shadowRoot.querySelector(".list") as HTMLElement;
    return node.getAnimations().every((animation) => animation.playState === "finished");
  });
  const list = await page.evaluate(() => {
    const host = document.getElementById("search") as HTMLElement & { shadowRoot: ShadowRoot };
    const field = host.shadowRoot.querySelector(".field") as HTMLElement;
    const node = host.shadowRoot.querySelector(".list") as HTMLElement;
    const option = host.shadowRoot.querySelector(".option") as HTMLElement;
    const style = getComputedStyle(node);
    const optionStyle = getComputedStyle(option);
    const before = node.scrollTop;
    node.scrollTop = 120;
    return {
      // AutoSuggestBox_Partial.cpp:1418-1448 offsets the popup by the text box height alone.
      gap: node.getBoundingClientRect().top - field.getBoundingClientRect().bottom,
      maxHeight: style.maxHeight,
      paddingTop: style.paddingTop,
      clientHeight: node.clientHeight,
      scrollHeight: node.scrollHeight,
      scrolled: node.scrollTop - before,
      option: {
        height: option.getBoundingClientRect().height,
        paddingLeft: optionStyle.paddingLeft,
        paddingRight: optionStyle.paddingRight,
        radius: optionStyle.borderRadius,
      },
    };
  });
  // AutoSuggestListMargin 0,2,0,2 and AutoSuggestListMaxHeight 374 (generic.xaml:118-120, 28).
  expect(list.gap).toBe(0);
  expect(list.maxHeight).toBe("374px");
  expect(list.paddingTop).toBe("2px");
  expect(list.clientHeight).toBeLessThanOrEqual(374);
  expect(list.scrollHeight).toBeGreaterThan(list.clientHeight);
  expect(list.scrolled).toBeGreaterThan(0);
  // ListViewItem_themeresources.xaml: ListViewItemMinHeight 40, Padding 16,0,12,0, radius 4.
  expect(list.option).toEqual({
    height: 40,
    paddingLeft: "16px",
    paddingRight: "12px",
    radius: "4px",
  });
});

test("a chosen suggestion stays in the field", async ({ page }) => {
  await ready(page);
  await box(page).fill("combo");
  await expect(options(page).first()).toHaveText("ComboBox");
  await box(page).press("ArrowDown");
  await box(page).press("Enter");
  await expect(page.locator(".page-view:not([hidden]) h1")).toHaveText("ComboBox");
  // AutoSuggestBox writes the chosen item back through UpdateTextOnSelect
  // (AutoSuggestBox_Partial.cpp) and MainWindow.xaml.cs:497-514 never clears the box.
  await expect(box(page)).toHaveValue("ComboBox");
  await expect(box(page)).toHaveAttribute("aria-expanded", "false");
  await expect(options(page).first()).toBeHidden();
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
