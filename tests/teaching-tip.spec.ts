import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, props: Record<string, string> = {}) {
  await page.goto("/tests/fixture.html");
  await page.evaluate((props) => {
    const tip = document.createElement("winui-teaching-tip") as any;
    tip.id = "probe";
    for (const [name, value] of Object.entries(props)) tip.setAttribute(name, value);
    document.body.append(tip);
  }, props);
  await page.evaluate(async () => await (document.querySelector("#probe") as any).updateComplete);
}

test("IsOpen controls visibility and CloseButtonContent hides the header X", async ({ page }) => {
  await mount(page, { heading: "Title", "close-button-content": "Close button" });
  await expect(page.locator("#probe")).toBeHidden();
  await page.locator("#probe").evaluate(async (el: any) => {
    el.isOpen = true;
    await el.updateComplete;
  });
  await expect(page.locator("#probe")).toBeVisible();
  await expect(page.locator("#probe .close")).toHaveCount(0);
  await page.locator("#probe winui-button").filter({ hasText: "Close button" }).click();
  await expect(page.locator("#probe")).toBeHidden();
});

test("ActionButtonContent raises action without closing the tip", async ({ page }) => {
  await mount(page, { "is-open": "", "action-button-content": "Action button" });
  await page
    .locator("#probe")
    .evaluate((el) => el.addEventListener("action", () => el.setAttribute("data-action", "")));
  await page.locator("#probe winui-button").filter({ hasText: "Action button" }).click();
  await expect(page.locator("#probe")).toHaveAttribute("data-action", "");
  await expect(page.locator("#probe")).toBeVisible();
});

test("HeroContent and IconSource render in their template regions", async ({ page }) => {
  await mount(page, { "is-open": "", "icon-source": "People" });
  await page.locator("#probe").evaluate(async (el: any) => {
    const image = document.createElement("img");
    image.src = "/assets/sample.webp";
    el.heroContent = image;
    await el.updateComplete;
  });
  await expect(page.locator("#probe .tip-icon svg")).toBeVisible();
  await expect(page.locator("#probe .hero img")).toBeVisible();
});

test("PreferredPlacement and PlacementMargin position Bottom and Top", async ({ page }) => {
  await mount(page, { "preferred-placement": "Bottom", "placement-margin": "20,20,20,20" });
  await page.evaluate(async () => {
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
    await (document.querySelector("#probe") as any).show(anchor);
  });
  await page
    .locator("#probe")
    .evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished.catch(() => {}))));
  let rect = await page.locator("#probe").boundingBox();
  expect(rect!.y).toBe(260);

  await page.locator("#probe").evaluate(async (el: any) => {
    el.preferredPlacement = "Top";
    await el.show(document.querySelector("#anchor"));
  });
  await page
    .locator("#probe")
    .evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished.catch(() => {}))));
  rect = await page.locator("#probe").boundingBox();
  expect(rect!.y + rect!.height).toBe(180);
});

test("light dismiss closes only when enabled and clicking outside", async ({ page }) => {
  await mount(page, { "is-open": "", heading: "Tip" });
  await page.mouse.click(500, 400);
  await expect(page.locator("#probe")).toBeVisible();
  await page.locator("#probe").evaluate(async (el: any) => {
    el.isLightDismissEnabled = true;
    el.isOpen = false;
    await el.updateComplete;
    el.isOpen = true;
    await el.updateComplete;
  });
  await page.waitForTimeout(20);
  await page.mouse.click(500, 400);
  await expect(page.locator("#probe")).toBeHidden();
});

test("the Gallery maps icon, buttons and hero content", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=TeachingTip");
  const tips = page.locator(".sample-frame winui-teaching-tip");
  await expect(tips).toHaveCount(3);
  /* No tip is open on load -- the gallery opens each one from its own button
     (TeachingTipPage.xaml.cs:16-29) -- so open them the same way before checking
     what they carry. */
  for (let index = 0; index < 3; index += 1) {
    await tips.nth(index).evaluate((tip) => (tip.previousElementSibling as HTMLElement).click());
  }
  await expect(tips.nth(0).locator(".tip-icon svg")).toBeVisible();
  await expect(
    tips.nth(1).locator("winui-button").filter({ hasText: "Action button" }),
  ).toBeVisible();
  await expect(
    tips.nth(1).locator("winui-button").filter({ hasText: "Close button" }),
  ).toBeVisible();
  await expect(tips.nth(2).locator(".hero img")).toBeVisible();
  const second = tips.nth(1);
  await second.locator("winui-button").filter({ hasText: "Close button" }).click();
  await expect(second).toBeHidden();
  await second.evaluate((tip) => (tip.previousElementSibling as HTMLElement).click());
  await expect(second).toBeVisible();
});
