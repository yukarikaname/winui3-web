import { test, expect } from "@playwright/test";

test("LeftItems and RightItems render independently and invoke their side", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const swipe = document.createElement("winui-swipe-control") as any;
    swipe.id = "probe";
    const left = document.createElement("winui-button");
    left.textContent = "Left action";
    const right = document.createElement("winui-button");
    right.textContent = "Right action";
    swipe.leftItems = [left];
    swipe.rightItems = [right];
    swipe.offset = 72;
    (swipe as any).invocations = [];
    swipe.addEventListener("swipe-item-invoked", (event: any) =>
      (swipe as any).invocations.push(event.detail.side),
    );
    document.body.append(swipe);
    await swipe.updateComplete;
  });
  await expect(page.locator("#probe .left")).toBeHidden();
  await expect(page.locator("#probe .right")).toBeVisible();
  await page.locator("#probe .right winui-button").click();
  await expect(page.locator("#probe .right")).toBeHidden();
  expect(await page.locator("#probe").evaluate((el: any) => el.invocations)).toEqual(["right"]);
  await page.locator("#probe").evaluate(async (el: any) => {
    el.side = "left";
    el.offset = 72;
    await el.updateComplete;
  });
  await expect(page.locator("#probe .left")).toBeVisible();
  await expect(page.locator("#probe .right")).toBeHidden();
  await page.locator("#probe .left winui-button").click();
  await expect(page.locator("#probe .left")).toBeHidden();
  expect(await page.locator("#probe").evaluate((el: any) => el.invocations)).toEqual([
    "right",
    "left",
  ]);
});

test("an empty side does not start a drag", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const swipe = document.createElement("winui-swipe-control") as any;
    swipe.id = "probe";
    document.body.append(swipe);
    await swipe.updateComplete;
  });
  const content = await page.locator("#probe .content").boundingBox();
  await page.mouse.move(content!.x + 100, content!.y + 20);
  await page.mouse.down();
  await page.mouse.move(content!.x + 20, content!.y + 20);
  await page.mouse.up();
  expect(await page.locator("#probe").evaluate((el: any) => el.offset)).toBe(0);
});
