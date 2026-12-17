import { test, expect } from "@playwright/test";

async function open(page: import("@playwright/test").Page) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=NavigationView");
  await expect(page.locator('[data-x-name="nvSample4"]')).toHaveAttribute("selected", "Category 1");
}

test("MenuItemTemplateSelector renders Category, Separator and Header with SamplePage1", async ({
  page,
}) => {
  await open(page);
  const nav = page.locator('[data-x-name="nvSample4"]');
  const categories = nav.locator(":scope > winui-navigation-item:not([slot])");
  await expect(categories).toHaveCount(4);
  await expect(categories.nth(0)).toHaveAttribute("icon", "Home");
  await expect(categories.nth(0)).toHaveAttribute("title", "This is category 1");
  await expect(categories.nth(1)).toHaveAttribute("icon", "Keyboard");
  await expect(categories.nth(2)).toHaveAttribute("icon", "Library");
  await expect(categories.nth(3)).toHaveAttribute("icon", "Mail");
  await expect(nav.locator("winui-navigation-header")).toHaveText("More categories");
  await expect(nav.locator("winui-navigation-item-separator")).toHaveCount(1);
  await expect(nav.locator("winui-navigation-item-separator .line")).toHaveCSS("height", "1px");
  await expect(nav.locator("winui-navigation-item-separator .line")).toHaveCSS(
    "margin",
    "0px 3px 0px 4px",
  );
  await expect(nav.locator(".navigation-header")).toHaveText("Sample Page 1");
  const frame = page.locator('[data-x-name="contentFrame4"]');
  await expect(frame).toHaveCount(1);
  await expect(frame.locator('[data-x-name="SourceElement"]')).toBeVisible();
  await expect(frame.locator('[data-x-name="SourceElement"]')).toHaveCSS("min-height", "150px");
  await expect(frame.getByText(/Lorem ipsum dolor sit amet/)).toBeVisible();
  expect(await frame.evaluate((el) => el.getBoundingClientRect().width)).toBeGreaterThan(0);
  await expect(page.locator('.sample-frame [data-type="MenuItemTemplateSelector"]')).toHaveCount(0);
});

test("category selection updates the source header and Settings navigates to its real page", async ({
  page,
}) => {
  await open(page);
  const nav = page.locator('[data-x-name="nvSample4"]');
  const frame = page.locator('[data-x-name="contentFrame4"]');
  await nav.locator('[value="Category 3"] button').click();
  await expect(nav).toHaveAttribute("selected", "Category 3");
  await expect(nav.locator(".navigation-header")).toHaveText("Sample Page 3");
  await expect(frame.locator('[data-x-name="SourceElement"]')).toBeVisible();

  await nav.locator("[data-settings] button").click();
  await expect(frame.getByText("Sample Settings Page")).toBeVisible();
  await expect(nav.locator(".navigation-header")).toHaveText("Sample Page 3");
  await nav.locator('[value="Category 4"] button').click();
  await expect(nav.locator(".navigation-header")).toHaveText("Sample Page 4");
  await expect(frame.locator('[data-x-name="SourceElement"]')).toBeVisible();
});

test("menu Tags navigate ordinary and Top views, including generated SamplePage4", async ({
  page,
}) => {
  await open(page);
  const left = page.locator('[data-x-name="nvSample5"]');
  const leftFrame = page.locator('[data-x-name="contentFrame5"]');
  await expect(left).toHaveAttribute("selected", "Menu Item1");
  await expect(leftFrame.locator('[data-x-name="SourceElement"]')).toBeVisible();
  await left.locator('[value="Menu Item4"] button').click();
  await expect(leftFrame.locator('[data-x-name="SourceElement"]')).toHaveCount(0);
  await expect(leftFrame.locator('[style*="darksalmon"]')).toHaveCSS(
    "background-color",
    "rgb(233, 150, 122)",
  );
  await expect(left.locator(".navigation-header")).toHaveText("This is Header Text");

  const top = page.locator('[data-x-name="nvSample6"]');
  await expect(top).toHaveAttribute("selected", "Menu Item1");
  await expect(top.locator(".navigation-content")).toHaveCSS("padding-top", "48px");
  await expect(top.locator(".pane-shell")).toHaveCSS("height", "48px");
  await top.locator('[value="Menu Item2"] button').click();
  await expect(
    page.locator('[data-x-name="contentFrame6"] [data-x-name="DestinationElement"]'),
  ).toBeVisible();
});
