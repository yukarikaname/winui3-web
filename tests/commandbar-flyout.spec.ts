import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, placement: string) {
  await page.goto("/tests/fixture.html");
  await page.evaluate((placement) => {
    const anchor = document.createElement("button");
    anchor.id = "anchor";
    anchor.textContent = "Anchor";
    Object.assign(anchor.style, {
      position: "absolute",
      left: "200px",
      top: "100px",
      width: "100px",
      height: "40px",
    });
    document.body.append(anchor);
    const flyout = document.createElement("winui-command-bar-flyout") as any;
    flyout.id = "probe";
    flyout.setAttribute("placement", placement);
    document.body.append(flyout);
  }, placement);
  await page.evaluate(async () => {
    const flyout = document.querySelector("#probe") as any;
    await flyout.show(document.querySelector("#anchor"));
  });
}

test("Bottom places the flyout below its anchor", async ({ page }) => {
  await mount(page, "Bottom");
  const result = await page.evaluate(() => {
    const flyout = document.querySelector("#probe") as HTMLElement;
    const rect = flyout.getBoundingClientRect();
    return { top: rect.top, left: rect.left, hidden: flyout.hidden };
  });
  expect(result).toEqual({ top: 144, left: 200, hidden: false });
});

test("Top places it above the anchor", async ({ page }) => {
  await mount(page, "Top");
  const result = await page.evaluate(() => {
    const rect = (document.querySelector("#probe") as HTMLElement).getBoundingClientRect();
    return { top: rect.top, left: rect.left };
  });
  expect(result.top).toBeLessThan(100);
  expect(result.left).toBe(200);
});

test("Right aligns to the anchor's right edge", async ({ page }) => {
  await mount(page, "Right");
  const result = await page.evaluate(() => {
    const rect = (document.querySelector("#probe") as HTMLElement).getBoundingClientRect();
    return { top: rect.top, left: rect.left };
  });
  expect(result).toEqual({ top: 100, left: 304 });
});

test("Left puts it to the anchor's left and clamps at the viewport edge", async ({ page }) => {
  await mount(page, "Left");
  const result = await page.evaluate(() => {
    const rect = (document.querySelector("#probe") as HTMLElement).getBoundingClientRect();
    return { top: rect.top, left: rect.left };
  });
  expect(result.top).toBe(100);
  expect(result.left).toBeGreaterThanOrEqual(4);
});

test("hide closes the surface again", async ({ page }) => {
  await mount(page, "Right");
  await page.evaluate(() => (document.querySelector("#probe") as any).hide());
  await expect(page.locator("#probe")).toBeHidden();
});
