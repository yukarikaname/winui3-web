import { test, expect, type Page } from "@playwright/test";

const cases = [
  { width: 600, theme: "light", page: "home" },
  { width: 600, theme: "light", page: "all" },
  { width: 600, theme: "light", page: "settings" },
  { width: 1200, theme: "light", page: "home" },
  { width: 1200, theme: "light", page: "all" },
  { width: 1200, theme: "light", page: "settings" },
  { width: 600, theme: "dark", page: "home" },
  { width: 600, theme: "dark", page: "all" },
  { width: 1200, theme: "dark", page: "home" },
  { width: 1200, theme: "dark", page: "all" },
];

async function open(page: Page, width: number, theme: string, value: string) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=" + width + "&h=760&theme=" + theme);
  await page.waitForFunction(() => customElements.get("winui-tile") !== undefined);
  await page.waitForTimeout(500);
  if (value !== "home") {
    await page.evaluate((name) => {
      const item = [...document.querySelectorAll("winui-navigation-item")].find(
        (node) => (node as HTMLElement & { value: string }).value === name,
      ) as HTMLElement & { shadowRoot: ShadowRoot };
      item.shadowRoot.querySelector<HTMLButtonElement>("button")!.click();
    }, value);
    await page.waitForTimeout(500);
  }
}

for (const item of cases) {
  test("page " + item.page + " at " + item.width + "px " + item.theme, async ({ page }) => {
    await open(page, item.width, item.theme, item.page);
    const state = await page.evaluate(() => {
      const win = document.querySelector(".window") as HTMLElement;
      const main = document.querySelector("main.page") as HTMLElement;
      const active = document.querySelector(".page-view:not([hidden])") as HTMLElement;
      const nav = document.querySelector("winui-navigation-view") as HTMLElement & {
        shadowRoot: ShadowRoot;
      };
      const pane = nav.shadowRoot.querySelector("nav")!;
      const winRect = win.getBoundingClientRect();
      const mainRect = main.getBoundingClientRect();
      const list = active?.querySelector(".list") as HTMLElement | null;
      const cards = list ? [...list.querySelectorAll(".sample")] : [];
      return {
        theme: document.documentElement.dataset.theme,
        winLeft: Math.round(winRect.left),
        winRight: Math.round(winRect.right),
        scrollWidth: document.documentElement.scrollWidth,
        viewport: window.innerWidth,
        mainLeft: Math.round(mainRect.left),
        mainRight: Math.round(mainRect.right),
        activeWidth: Math.round(active?.getBoundingClientRect().width ?? 0),
        mainWidth: Math.round(mainRect.width),
        pane: getComputedStyle(pane).backgroundColor,
        overflowCards: cards.filter((card) => {
          const rect = card.getBoundingClientRect();
          return (
            list &&
            (rect.left < list.getBoundingClientRect().left - 1 ||
              rect.right > list.getBoundingClientRect().right + 1)
          );
        }).length,
      };
    });
    expect(state.theme).toBe(item.theme);
    expect(state.scrollWidth, JSON.stringify(state)).toBeLessThanOrEqual(state.viewport);
    expect(state.mainLeft).toBeGreaterThanOrEqual(state.winLeft);
    expect(state.mainRight).toBeLessThanOrEqual(state.winRight + 1);
    expect(state.activeWidth).toBeLessThanOrEqual(state.mainWidth + 1);
    expect(state.overflowCards).toBe(0);
    expect(state.pane).toBe(item.theme === "dark" ? "rgb(44, 44, 44)" : "rgb(249, 249, 249)");
  });
}
