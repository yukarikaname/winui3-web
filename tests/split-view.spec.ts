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
  expect(initial.width).toBe(256);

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
  expect(closed.width).toBe(48);

  await page.evaluate(() => {
    const slider = document.querySelector(
      '[data-x-name="compactPaneLengthSlider"]',
    ) as HTMLElement & { value: number };
    slider.value = 96;
    slider.dispatchEvent(new Event("input", { bubbles: true }));
    slider.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await page.waitForTimeout(250);
  expect((await state(page)).width).toBe(96);

  await page.evaluate(() => {
    const button = document.querySelector('[data-x-name="togglePaneButton"]') as HTMLElement & {
      checked: boolean;
    };
    button.checked = true;
    button.dispatchEvent(new Event("toggled", { bubbles: true }));
  });
  await page.waitForTimeout(250);
  expect(await state(page)).toEqual({ paneOpen: true, width: 256 });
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
