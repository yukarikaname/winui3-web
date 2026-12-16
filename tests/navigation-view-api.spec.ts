import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, props: Record<string, unknown> = {}) {
  await page.goto("/tests/fixture.html");
  await page.evaluate((props) => {
    const nav = document.createElement("winui-navigation-view") as any;
    nav.id = "probe";
    for (const [name, value] of Object.entries(props)) {
      if (typeof value === "string") nav.setAttribute(name, value);
      else nav[name] = value;
    }
    nav.innerHTML =
      '<winui-navigation-item value="home">Home</winui-navigation-item><winui-navigation-item value="other">Other</winui-navigation-item>';
    document.body.append(nav);
  }, props);
  await page.evaluate(async () => await (document.querySelector("#probe") as any).updateComplete);
}

test("MenuItems and FooterMenuItems are real collections and settings is optional", async ({
  page,
}) => {
  await mount(page, { "is-settings-visible": "false" });
  await expect(page.locator("#probe winui-navigation-item[value='settings']")).toBeHidden();
  await page.locator("#probe").evaluate(async (el: any) => {
    el.isSettingsVisible = true;
    await el.updateComplete;
  });
  expect(
    await page
      .locator("#probe")
      .evaluate(
        (el: any) =>
          [...el.querySelectorAll("winui-navigation-item")].filter(
            (item: any) => item.value === "settings",
          ).length,
      ),
  ).toBe(1);
  await page.locator("#probe").evaluate(async (el: any) => {
    const footer = document.createElement("winui-navigation-item");
    footer.value = "about";
    el.footerMenuItems = [footer];
    await el.updateComplete;
  });
  expect(await page.locator("#probe").evaluate((el: any) => el.footerMenuItems.length)).toBe(1);
  const footerItem = page.locator("#probe [slot='footer']:not([data-settings])");
  await expect(footerItem).toBeVisible();
  expect(await footerItem.evaluate((el: any) => el.value)).toBe("about");
  expect(await page.locator("#probe").evaluate((el: any) => el.menuItems.length)).toBe(2);
});

test("IsBackButtonVisible renders and raises back", async ({ page }) => {
  await mount(page, { "is-back-button-visible": "visible" });
  await page
    .locator("#probe")
    .evaluate((el) => el.addEventListener("back", () => el.setAttribute("data-back", "")));
  await page.locator("#probe .back").click();
  await expect(page.locator("#probe")).toHaveAttribute("data-back", "");
  await page.locator("#probe").evaluate(async (el: any) => {
    el.isBackButtonVisible = "collapsed";
    await el.updateComplete;
  });
  await expect(page.locator("#probe .back")).toHaveCount(0);
});

test("Auto uses ExpandedModeThresholdWidth and LeftMinimal hides the rail", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await mount(page, { "expanded-mode-threshold-width": "1000" });
  await expect(page.locator("#probe")).toHaveAttribute("open", "");
  await page.setViewportSize({ width: 800, height: 800 });
  await page.evaluate(() => window.dispatchEvent(new Event("resize")));
  await expect(page.locator("#probe")).not.toHaveAttribute("open", "");
  await page.setViewportSize({ width: 600, height: 800 });
  await page.evaluate(() => window.dispatchEvent(new Event("resize")));
  await expect(page.locator("#probe")).toHaveAttribute("minimal", "");
  await page.locator("#probe").evaluate(async (el: any) => {
    el.paneDisplayMode = "LeftMinimal";
    await el.updateComplete;
  });
  await expect(page.locator("#probe")).toHaveAttribute("minimal", "");
});

test("SelectionFollowsFocus selects only when enabled", async ({ page }) => {
  await mount(page);
  const first = page.locator("#probe winui-navigation-item").first();
  await first.locator("button").focus();
  await page.keyboard.press("ArrowDown");
  expect(await page.locator("#probe").evaluate((el: any) => el.selected)).toBe("");
  await mount(page, { "selection-follows-focus": "enabled" });
  await page.locator("#probe winui-navigation-item").first().locator("button").focus();
  await page.keyboard.press("ArrowDown");
  expect(await page.locator("#probe").evaluate((el: any) => el.selected)).toBe("other");
});

test("AutoSuggestBox, PaneCustomContent and PaneFooter render in their regions", async ({
  page,
}) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const nav = document.createElement("winui-navigation-view") as any;
    nav.id = "probe";
    nav.autoSuggestBox = document.createElement("winui-auto-suggest-box");
    nav.paneCustomContent = document.createElement("strong");
    nav.paneCustomContent.textContent = "Custom";
    nav.paneFooter = document.createElement("em");
    nav.paneFooter.textContent = "Footer";
    document.body.append(nav);
    await nav.updateComplete;
  });
  await expect(page.locator("#probe .auto-suggest winui-auto-suggest-box")).toBeVisible();
  await expect(page.locator("#probe .pane-custom-content")).toHaveText("Custom");
  await expect(page.locator("#probe .pane-footer")).toHaveText("Footer");
});

test("MenuItemTemplateSelector applies a template to each navigation item", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const nav = document.createElement("winui-navigation-view") as any;
    nav.id = "probe";
    nav.menuItemTemplateSelector = (data: unknown) => (value: unknown) => {
      const strong = document.createElement("strong");
      strong.textContent = String(value).toUpperCase();
      return strong;
    };
    nav.innerHTML = '<winui-navigation-item value="home">Home</winui-navigation-item>';
    document.body.append(nav);
    await nav.updateComplete;
  });
  await expect(page.locator("#probe .label strong")).toHaveText("HOME");
});

test("an explicit close and a compact pane opening survive later updates", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await mount(page);
  await page.locator("#probe").evaluate(async (el: any) => {
    el.open = false;
    await el.updateComplete;
    el.selected = "home";
    await el.updateComplete;
  });
  await expect(page.locator("#probe")).not.toHaveAttribute("open", "");
  await page.locator("#probe").evaluate(async (el: any) => {
    el.paneDisplayMode = "LeftCompact";
    await el.updateComplete;
    el.open = true;
    await el.updateComplete;
    el.selected = "other";
    await el.updateComplete;
  });
  await expect(page.locator("#probe")).toHaveAttribute("open", "");
});

test("the Gallery XBF maps navigation enums, collections and pane content", async ({ page }) => {
  await page.goto("/index.html?w=704&h=511&theme=light");
  await page.waitForFunction(() => customElements.get("winui-tile") !== undefined);
  await page.evaluate(() => {
    const card = [...document.querySelectorAll("#recent-row .sample")].find((element) =>
      element.textContent?.startsWith("NavigationView"),
    ) as HTMLElement;
    card.click();
  });
  await page.waitForFunction(
    () => document.querySelectorAll(".sample-frame winui-navigation-view").length > 0,
  );
  const samples = await page.evaluate(async () => {
    const views = [...document.querySelectorAll(".sample-frame winui-navigation-view")] as any[];
    await Promise.all(views.map((view) => view.updateComplete));
    return views.map((view) => ({
      mode: view.paneDisplayMode,
      back: view.isBackButtonVisible,
      follows: view.selectionFollowsFocus,
      footer: view.footerMenuItems.length,
      search: view.autoSuggestBox?.tagName.toLowerCase() ?? "",
      custom: view.paneCustomContent?.textContent?.trim() ?? "",
      paneFooter: view.paneFooter?.querySelectorAll("winui-navigation-item").length ?? 0,
      paneFooterIcons:
        [...(view.paneFooter?.querySelectorAll("winui-navigation-item") ?? [])]
          .map((item) => item.getAttribute("icon"))
          .join(",") ?? "",
    }));
  });
  expect(
    samples.some(
      (sample) =>
        sample.mode === "top" && sample.back === "collapsed" && sample.follows === "enabled",
    ),
  ).toBe(true);
  expect(samples.some((sample) => sample.mode === "left" && sample.footer > 0)).toBe(true);
  expect(
    samples.some(
      (sample) =>
        sample.search === "winui-auto-suggest-box" &&
        sample.custom === "More info" &&
        sample.paneFooter === 2 &&
        sample.paneFooterIcons === "Download,Favorite",
    ),
  ).toBe(true);
});

test("a consumer Settings item replaces the generated one", async ({ page }) => {
  await mount(page);
  await expect(page.locator("#probe [data-settings]")).toHaveCount(1);
  await page.locator("#probe").evaluate(async (el: any) => {
    const custom = document.createElement("winui-navigation-item");
    custom.id = "custom-settings";
    custom.value = "settings";
    custom.textContent = "Preferences";
    el.append(custom);
    await el.updateComplete;
  });
  await expect(page.locator("#probe [data-settings]")).toHaveCount(0);
  await expect(page.locator("#custom-settings")).toBeVisible();
  expect(
    await page
      .locator("#probe")
      .evaluate(
        (el: any) => [...el.children].filter((item: any) => item.value === "settings").length,
      ),
  ).toBe(1);
});

test("Top keyboard navigation accepts the source enum casing", async ({ page }) => {
  await mount(page, { "selection-follows-focus": "enabled" });
  await page.locator("#probe").evaluate(async (el: any) => {
    el.paneDisplayMode = "Top";
    await el.updateComplete;
  });
  await page.locator("#probe winui-navigation-item").first().locator("button").focus();
  await page.keyboard.press("ArrowRight");
  expect(await page.locator("#probe").evaluate((el: any) => el.selected)).toBe("other");
});
