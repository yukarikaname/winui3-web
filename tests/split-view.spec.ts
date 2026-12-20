import { test, expect, type Page } from "@playwright/test";

async function open(page: Page) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=SplitView");
  await expect(page.locator(".x-splitview").first()).toBeAttached();
  await page.waitForTimeout(500);
}

function state(page: Page) {
  return page.evaluate(() => {
    const split = document.querySelector(".x-splitview") as HTMLElement;
    const pane = split.querySelector<HTMLElement>(".pane") as HTMLElement;
    return {
      paneOpen: split.hasAttribute("pane-open"),
      width: pane.getBoundingClientRect().width,
    };
  });
}

test("the page's button opens the pane and its sliders set the lengths", async ({ page }) => {
  await open(page);
  // togglePaneButton starts IsChecked="True", so the pane opens at OpenPaneLength, which the
  // page's slider seeds at 256.
  const initial = await state(page);
  expect(initial.paneOpen).toBe(true);
  // The pane-length bindings settle with the sliders; a loaded runner needs a poll.
  await expect.poll(async () => (await state(page)).width).toBe(256);

  await page.evaluate(() => {
    const button = document.querySelector('[data-x-name="togglePaneButton"]') as HTMLElement & {
      checked: boolean;
    };
    button.checked = false;
    button.dispatchEvent(new Event("toggled", { bubbles: true }));
  });
  await page.waitForTimeout(250);
  const closed = await state(page);
  expect(closed.paneOpen).toBe(false);
  // Closed, the pane rests at CompactPaneLength -- the other slider seeds 48.
  await expect.poll(async () => (await state(page)).width).toBe(48);

  await page.evaluate(() => {
    const slider = document.querySelector(
      '[data-x-name="compactPaneLengthSlider"]',
    ) as HTMLElement & { value: number };
    slider.value = 96;
    slider.dispatchEvent(new Event("input", { bubbles: true }));
    slider.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await expect.poll(async () => (await state(page)).width).toBe(96);

  await page.evaluate(() => {
    const button = document.querySelector('[data-x-name="togglePaneButton"]') as HTMLElement & {
      checked: boolean;
    };
    button.checked = true;
    button.dispatchEvent(new Event("toggled", { bubbles: true }));
  });
  await expect.poll(() => state(page)).toEqual({ paneOpen: true, width: 256 });
});

test("the pane overlays the content and carries the chrome background", async ({ page }) => {
  await open(page);
  const layout = await page.evaluate(() => {
    const split = document.querySelector(".x-splitview") as HTMLElement;
    const pane = split.querySelector<HTMLElement>(".pane") as HTMLElement;
    const content = split.querySelector<HTMLElement>(".content") as HTMLElement;
    const splitRect = split.getBoundingClientRect();
    const paneRect = pane.getBoundingClientRect();
    const contentRect = content.getBoundingClientRect();
    return {
      overlays: paneRect.left === splitRect.left && paneRect.top === splitRect.top,
      contentFills: contentRect.width === splitRect.width,
      background: getComputedStyle(pane).backgroundColor,
      paneText: pane.textContent ?? "",
      contentText: content.textContent ?? "",
    };
  });
  expect(layout.overlays).toBe(true);
  expect(layout.contentFills).toBe(true);
  // SystemChromeMediumLowColor in the light dictionary is #FFF2F2F2.
  expect(layout.background).toBe("rgb(242, 242, 242)");
  expect(layout.paneText).toContain("PANE CONTENT");
  expect(layout.contentText).toContain("SPLITVIEW CONTENT");
});

test("the pane's nav links fill the list, answer clicks and swap with the placement", async ({
  page,
}) => {
  await open(page);
  const items = page.locator('[data-x-name="NavLinksList"] winui-list-view-item');
  // SplitViewPage.xaml.cs fills the four nav links; the left layout leads with the icon.
  await expect(items).toHaveCount(4);
  await expect(items.first()).toContainText("People");
  const iconLeads = () =>
    page.evaluate(() => {
      const grid = document.querySelector(
        '[data-x-name="NavLinksList"] winui-list-view-item > div',
      ) as HTMLElement | null;
      return grid?.children[0]?.className.includes("x-glyph") ?? false;
    });
  await expect.poll(iconLeads).toBe(true);

  // NavLinksList_ItemClick writes "<Label> Page" into the content TextBlock.
  await items.nth(2).click();
  await expect(page.locator('[data-x-name="content"]')).toHaveText("Message Page");

  // The Placement toggle moves the pane right and trails the icon.
  await page.locator('winui-toggle-switch[header="Placement"]').locator("button").click();
  await expect.poll(iconLeads).toBe(false);
});
