import { test, expect, type Page } from "@playwright/test";

type Width = 600 | 800 | 1000 | 1200;

async function load(page: Page, width: Width) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=" + width + "&h=760&theme=light");
  await page.waitForFunction(() => customElements.get("winui-tile") !== undefined);
  await page.waitForTimeout(700);
}

const read = (page: Page) =>
  page.evaluate(() => {
    const win = document.querySelector(".window") as HTMLElement;
    const nav = document.querySelector("winui-navigation-view") as HTMLElement & {
      open: boolean;
      selected: string;
      shadowRoot: ShadowRoot;
    };
    const shell = document.querySelector(".shell") as HTMLElement;
    const main = document.querySelector("main.page") as HTMLElement;
    const pane = nav.shadowRoot.querySelector("nav")!;
    const home = [...nav.querySelectorAll("winui-navigation-item")].find(
      (item) => (item as HTMLElement & { value: string }).value === "home",
    ) as HTMLElement & { shadowRoot: ShadowRoot };
    const button = home.shadowRoot.querySelector("button")!.getBoundingClientRect();
    const indicator = home.shadowRoot.querySelector(".indicator") as HTMLElement;
    const bar = indicator.getBoundingClientRect();
    return {
      mode: win.dataset.navMode,
      winLeft: Math.round(win.getBoundingClientRect().left),
      navWidth: Math.round(nav.getBoundingClientRect().width),
      open: nav.open,
      selected: nav.selected,
      contentLeft: Math.round(main.getBoundingClientRect().left),
      column: getComputedStyle(shell).gridTemplateColumns,
      pane: getComputedStyle(pane).backgroundColor,
      scheme: getComputedStyle(nav).colorScheme,
      barOpacity: getComputedStyle(indicator).opacity,
      barLeft: Math.abs(bar.left - button.left),
      barCentre: Math.abs(bar.top + bar.height / 2 - (button.top + button.height / 2)),
    };
  });

const toggle = (page: Page) =>
  page.evaluate(() => {
    const bar = document.querySelector("winui-title-bar") as HTMLElement & {
      shadowRoot: ShadowRoot;
    };
    bar.shadowRoot.querySelector<HTMLElement>(".pane-toggle")!.click();
  });

for (const width of [600, 800, 1000, 1200] as Width[]) {
  test("shell invariants at " + width + "px", async ({ page }) => {
    await load(page, width);
    const before = await read(page);
    const expectedMode = width < 641 ? "minimal" : width < 1008 ? "compact" : "expanded";
    expect(before.mode).toBe(expectedMode);
    expect(before.selected).toBe("home");
    expect(before.pane).toBe("rgb(249, 249, 249)");
    expect(before.scheme).toBe("light dark");
    if (expectedMode !== "minimal") {
      expect(before.barOpacity).toBe("1");
      expect(before.barLeft).toBeLessThanOrEqual(0.5);
      expect(before.barCentre).toBeLessThanOrEqual(0.5);
    }

    const rail = expectedMode === "minimal" ? 0 : 48;
    const openWidth = expectedMode === "expanded" ? 320 : rail;
    const contentOffset = expectedMode === "expanded" ? 320 : rail;
    expect(before.navWidth).toBe(openWidth);
    expect(before.contentLeft).toBe(before.winLeft + contentOffset);

    if (expectedMode === "expanded") {
      await toggle(page);
      await page.waitForTimeout(400);
      const closed = await read(page);
      expect(closed.open).toBe(false);
      expect(closed.navWidth).toBe(48);
      expect(closed.column.startsWith("48px")).toBe(true);
      expect(closed.contentLeft).toBe(before.contentLeft - 272);

      await toggle(page);
      await page.waitForTimeout(400);
      const reopened = await read(page);
      expect(reopened.open).toBe(true);
      expect(reopened.navWidth).toBe(320);
      expect(reopened.contentLeft).toBe(before.contentLeft);
    } else {
      await toggle(page);
      await page.waitForTimeout(400);
      const opened = await read(page);
      expect(opened.open).toBe(true);
      expect(opened.navWidth).toBe(320);
      // Compact/minimal open as an overlay: the content column does not move.
      expect(opened.contentLeft).toBe(before.contentLeft);
    }
  });
}
