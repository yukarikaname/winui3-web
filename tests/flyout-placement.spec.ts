import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, tag: string, placement: string) {
  await page.goto("/tests/fixture.html");
  await page.evaluate(
    async ({ tag, placement }) => {
      const anchor = document.createElement("button");
      anchor.id = "anchor";
      Object.assign(anchor.style, {
        position: "absolute",
        left: "200px",
        top: "200px",
        width: "100px",
        height: "40px",
      });
      document.body.append(anchor);
      const flyout = document.createElement(tag) as any;
      flyout.id = "probe";
      flyout.key = "Flyout1";
      flyout.placement = placement;
      document.body.append(flyout);
      await flyout.show(anchor);
      await Promise.all(
        flyout.getAnimations().map((animation: Animation) => animation.finished.catch(() => {})),
      );
    },
    { tag, placement },
  );
}

test("Flyout supports Top placement and key metadata", async ({ page }) => {
  await mount(page, "winui-flyout", "Top");
  const rect = await page.locator("#probe").boundingBox();
  expect(rect!.y + rect!.height).toBeLessThan(200);
  expect(await page.locator("#probe").evaluate((el: any) => el.key)).toBe("Flyout1");
});

test("MenuFlyout supports Right placement and hide", async ({ page }) => {
  await mount(page, "winui-menu-flyout", "Right");
  const rect = await page.locator("#probe").boundingBox();
  expect(rect!.x).toBe(304);
  expect(rect!.y).toBe(200);
  await page.locator("#probe").evaluate((el: any) => el.hide());
  await expect(page.locator("#probe")).toBeHidden();
});

test("Full placement covers the viewport", async ({ page }) => {
  await mount(page, "winui-flyout", "Full");
  const rect = await page.locator("#probe").boundingBox();
  expect(rect!.x).toBe(0);
  expect(rect!.y).toBe(0);
  expect(rect!.width).toBe(page.viewportSize()!.width);
  expect(rect!.height).toBe(page.viewportSize()!.height);
});
