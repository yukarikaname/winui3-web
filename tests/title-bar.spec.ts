import { test, expect } from "@playwright/test";

test("IconSource accepts an image or a Segoe icon name", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const bar = document.createElement("winui-title-bar") as any;
    bar.id = "probe";
    bar.iconSource = "/assets/icon.webp";
    document.body.append(bar);
    await bar.updateComplete;
  });
  await expect(page.locator("#probe img.app-icon")).toHaveAttribute("src", "/assets/icon.webp");
  await page.locator("#probe").evaluate(async (el: any) => {
    el.iconSource = "Home";
    await el.updateComplete;
  });
  await expect(page.locator("#probe span.app-icon svg")).toBeVisible();
});

test("RightHeader sits between content and the drag/caption area", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const bar = document.createElement("winui-title-bar") as any;
    bar.id = "probe";
    bar.setAttribute("caption-buttons", "");
    const person = document.createElement("winui-person-picture");
    person.setAttribute("initials", "JD");
    bar.rightHeader = person;
    document.body.append(bar);
    await bar.updateComplete;
  });
  await expect(page.locator("#probe .right-header winui-person-picture")).toContainText("JD");
  const right = await page.locator("#probe .right-header").boundingBox();
  const drag = await page.locator("#probe .drag").boundingBox();
  expect(right!.x + right!.width).toBeLessThanOrEqual(drag!.x + 1);
});

test("the Gallery maps ImageIconSource, RightHeader and content", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=TitleBar");
  const bar = page.locator(".sample-frame winui-title-bar").first();
  await expect(bar.locator("img.app-icon")).toHaveAttribute("src", /GalleryIcon\.ico/);
  const person = bar.locator(".right-header winui-person-picture");
  await expect(person).toContainText("JD");
  expect(await person.evaluate((el) => getComputedStyle(el).width)).toBe("30px");
  await expect(bar.locator("winui-auto-suggest-box").first()).toBeVisible();
});
