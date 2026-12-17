import { test, expect } from "@playwright/test";

test("the source formula handles positive and negative clamped shifts", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const source = document.createElement("div");
    source.id = "source";
    source.style.cssText = "width:100px;height:100px;overflow:auto";
    const content = document.createElement("div");
    content.style.height = "1000px";
    source.append(content);
    const view = document.createElement("winui-parallax-view") as any;
    view.id = "probe";
    view.verticalShift = 500;
    view.source = source;
    view.style.cssText = "width:100px;height:100px";
    const child = document.createElement("div");
    view.append(child);
    document.body.append(source, view);
    await view.updateComplete;
  });
  const view = page.locator("#probe");
  const source = page.locator("#source");
  const scroll = async (top: number) => {
    await source.evaluate((el, top) => {
      el.scrollTop = top;
      el.dispatchEvent(new Event("scroll"));
    }, top);
  };
  await scroll(450);
  await expect(view.locator(".parallax-child")).toHaveCSS(
    "transform",
    "matrix(1, 0, 0, 1, 0, -250)",
  );
  expect(await view.locator(".parallax-child").evaluate((el) => el.style.height)).toBe(
    "calc(100% + 500px)",
  );
  await scroll(900);
  await expect(view.locator(".parallax-child")).toHaveCSS(
    "transform",
    "matrix(1, 0, 0, 1, 0, -500)",
  );
  await scroll(0);
  await expect(view.locator(".parallax-child")).toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, 0)");

  await view.evaluate(async (el: any) => {
    el.verticalShift = -500;
    await el.updateComplete;
  });
  await expect(view.locator(".parallax-child")).toHaveCSS(
    "transform",
    "matrix(1, 0, 0, 1, 0, -500)",
  );
  await scroll(450);
  await expect(view.locator(".parallax-child")).toHaveCSS(
    "transform",
    "matrix(1, 0, 0, 1, 0, -250)",
  );
  await scroll(900);
  await expect(view.locator(".parallax-child")).toHaveCSS("transform", "matrix(1, 0, 0, 1, 0, 0)");
});

test("both Gallery sources drive the image to -500px at the bottom", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ParallaxView");
  const views = page.locator(".sample-frame winui-parallax-view");
  await expect(views).toHaveCount(2);
  await expect(views.first()).toBeVisible();
  await expect(views.locator("img[src*='cliff.jpg']")).toHaveCount(2);
  await expect(page.locator('.sample-frame [data-type="ParallaxView"]')).toHaveCount(0);
  await expect(page.locator('.sample-frame [data-type="ItemsPageBase"]')).toHaveCount(0);

  const list = page.locator(".sample-frame winui-list-view").first();
  await expect(list.locator("winui-list-view-item")).toHaveCount(127, { timeout: 10000 });
  const listScroll = list.locator(".items");
  expect(await listScroll.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
  await listScroll.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
    el.dispatchEvent(new Event("scroll"));
  });
  await expect(views.nth(0).locator(".parallax-child")).toHaveCSS(
    "transform",
    "matrix(1, 0, 0, 1, 0, -500)",
  );

  const scroll = page.locator(".sample-frame .x-scroll");
  await scroll.evaluate((el) => {
    el.scrollTop = el.scrollHeight;
    el.dispatchEvent(new Event("scroll"));
  });
  await expect(views.nth(1).locator(".parallax-child")).toHaveCSS(
    "transform",
    "matrix(1, 0, 0, 1, 0, -500)",
  );

  await listScroll.evaluate((el) => {
    el.scrollTop = 0;
    el.dispatchEvent(new Event("scroll"));
  });
  await expect(views.nth(0).locator(".parallax-child")).toHaveCSS(
    "transform",
    "matrix(1, 0, 0, 1, 0, 0)",
  );
});
