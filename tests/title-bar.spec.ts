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

test("Subtitle uses the secondary caption style and collapses when empty", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const bar = document.createElement("winui-title-bar") as any;
    bar.id = "probe";
    bar.heading = "Title";
    bar.subtitle = "Preview";
    document.body.append(bar);
    await bar.updateComplete;
  });
  const subtitle = page.locator("#probe .subtitle");
  await expect(subtitle).toHaveText("Preview");
  expect(await subtitle.evaluate((el) => getComputedStyle(el).fontSize)).toBe("12px");
  expect(await subtitle.evaluate((el) => getComputedStyle(el).marginInlineEnd)).toBe("16px");
  expect(await subtitle.evaluate((el) => getComputedStyle(el).color)).not.toBe(
    await page.locator("#probe .title").evaluate((el) => getComputedStyle(el).color),
  );
  await page.locator("#probe").evaluate(async (el: any) => {
    el.subtitle = "";
    await el.updateComplete;
  });
  await expect(page.locator("#probe .subtitle")).toHaveCount(0);
  await expect(page.locator("#probe .title")).toHaveText("Title");
});

test("the Gallery keeps title, subtitle and visibility bindings live", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=TitleBar");
  const bar = page.locator(".sample-frame winui-title-bar").first();
  await expect(bar.locator(".title")).toHaveText("WinUI Gallery");
  await expect(bar.locator(".subtitle")).toHaveText("Preview");
  await expect(bar.locator(".back")).toHaveCount(0);
  await expect(bar.locator(".pane-toggle")).toHaveCount(0);
  await expect(page.locator('.sample-frame [data-type="Binding"]')).toHaveCount(0);

  const title = page.locator('.sample-frame winui-text-box[header="Title"]');
  const subtitle = page.locator('.sample-frame winui-text-box[header="Subtitle"]');
  await title.locator("input").fill("WinUI controls");
  await expect(bar.locator(".title")).toHaveText("WinUI controls");
  await subtitle.locator("input").fill("Web preview");
  await expect(bar.locator(".subtitle")).toHaveText("Web preview");
  await subtitle.locator("input").fill("");
  await expect(bar.locator(".subtitle")).toHaveCount(0);

  const back = page.locator('.sample-frame winui-toggle-switch[header="IsBackButtonVisible"]');
  const pane = page.locator(
    '.sample-frame winui-toggle-switch[header="IsPaneToggleButtonVisible"]',
  );
  await back.locator("button").click();
  await expect(bar.locator(".back")).toBeVisible();
  await pane.locator("button").click();
  await expect(bar.locator(".pane-toggle")).toBeVisible();
  await back.locator("button").click();
  await expect(bar.locator(".back")).toHaveCount(0);
  await pane.locator("button").click();
  await expect(bar.locator(".pane-toggle")).toHaveCount(0);
});
