import { test, expect } from "@playwright/test";

test("the gallery uses the browser as its window, with no inner frame", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/index.html?theme=light");
  await page.waitForFunction(() => customElements.get("winui-tile") !== undefined);
  const chrome = await page.evaluate(() => {
    const win = document.querySelector(".window") as HTMLElement;
    return {
      width: Math.round(win.getBoundingClientRect().width),
      height: Math.round(win.getBoundingClientRect().height),
      radius: getComputedStyle(win).borderRadius,
      handles: win.querySelectorAll(".resize-handle").length,
      caption: win.querySelector("winui-title-bar")!.shadowRoot!.querySelector(".caption"),
      bodyBackground: getComputedStyle(document.body).backgroundImage,
      bodyOverflow: getComputedStyle(document.body).overflow,
      bodyOverscroll: getComputedStyle(document.body).overscrollBehavior,
    };
  });
  expect(chrome).toEqual({
    width: 1280,
    height: 800,
    radius: "0px",
    handles: 0,
    caption: null,
    bodyBackground: "none",
    bodyOverflow: "hidden",
    bodyOverscroll: "none",
  });
});

test("the gallery fills the browser and follows its resize across pane thresholds", async ({
  page,
}) => {
  await page.setViewportSize({ width: 900, height: 700 });
  await page.goto("/index.html?theme=light");
  const settle = (mode: string) =>
    page.waitForFunction(
      (mode) => (document.querySelector(".window") as HTMLElement).dataset.navMode === mode,
      mode,
    );
  const state = () =>
    page.evaluate(() => {
      const win = document.querySelector(".window") as HTMLElement;
      const nav = document.querySelector("winui-navigation-view") as HTMLElement & {
        open: boolean;
      };
      return {
        width: Math.round(win.getBoundingClientRect().width),
        height: Math.round(win.getBoundingClientRect().height),
        mode: win.dataset.navMode,
        open: nav.open,
        rail: Math.round(nav.getBoundingClientRect().width),
      };
    });

  await settle("compact");
  expect((await state()).mode).toBe("compact");
  await page.setViewportSize({ width: 1280, height: 900 });
  await settle("expanded");
  await page.waitForFunction(
    () =>
      Math.round(document.querySelector("winui-navigation-view")!.getBoundingClientRect().width) ===
      320,
  );
  let now = await state();
  expect(now).toMatchObject({ width: 1280, height: 900, mode: "expanded", open: true, rail: 320 });

  await page.setViewportSize({ width: 700, height: 600 });
  await settle("compact");
  await page.waitForFunction(
    () =>
      Math.round(document.querySelector("winui-navigation-view")!.getBoundingClientRect().width) ===
      48,
  );
  now = await state();
  expect(now).toMatchObject({ width: 700, height: 600, mode: "compact", open: false, rail: 48 });
});

test("the browser's dark colour scheme applies when no theme is pinned", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/index.html");
  await page.waitForFunction(() => customElements.get("winui-tile") !== undefined);
  await page.waitForFunction(
    () => document.querySelector("winui-navigation-view")?.getAttribute("data-theme") === "dark",
  );
  const state = await page.evaluate(() => ({
    root: document.documentElement.dataset.theme ?? null,
    nav: document.querySelector("winui-navigation-view")?.getAttribute("data-theme"),
    body: getComputedStyle(document.body).backgroundColor,
    scheme: getComputedStyle(document.documentElement).colorScheme,
  }));
  expect(state).toEqual({ root: null, nav: "dark", body: "rgb(32, 32, 32)", scheme: "dark" });
});
