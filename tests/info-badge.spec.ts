import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, props: Record<string, string> = {}) {
  await page.goto("/tests/fixture.html");
  await page.evaluate((props) => {
    const el = document.createElement("winui-info-badge");
    el.id = "probe";
    for (const [name, value] of Object.entries(props)) el.setAttribute(name, value);
    document.body.append(el);
  }, props);
  await page.evaluate(async () => await (document.querySelector("#probe") as any).updateComplete);
}

test("the default is a 4px dot without an icon", async ({ page }) => {
  await mount(page);
  await expect(page.locator("#probe .badge svg")).toHaveCount(0);
  const box = await page.locator("#probe .badge").boundingBox();
  expect([box!.width, box!.height]).toEqual([4, 4]);
});

test("a nonnegative Value takes priority over IconSource", async ({ page }) => {
  await mount(page, { value: "3", "icon-source": "Accept" });
  await expect(page.locator("#probe .badge")).toHaveText("3");
  await expect(page.locator("#probe .badge svg")).toHaveCount(0);
});

test("IconSource uses the generated 12x9 SVG and no value text", async ({ page }) => {
  await mount(page, { "icon-source": "" });
  const icon = page.locator("#probe .badge svg");
  await expect(icon).toBeVisible();
  expect(await icon.evaluate((el) => getComputedStyle(el).width)).toBe("12px");
  expect(await icon.evaluate((el) => getComputedStyle(el).height)).toBe("9px");
  await expect(page.locator("#probe .badge")).toHaveAttribute("data-icon", "true");
  await expect(page.locator("#probe .badge")).toHaveAttribute("data-value", "false");
});

test("Background follows the inline style on the host and badge", async ({ page }) => {
  await mount(page);
  await page.locator("#probe").evaluate(async (el: any) => {
    el.style.background = "rgb(196, 43, 28)";
    await el.updateComplete;
  });
  expect(
    await page.locator("#probe .badge").evaluate((el) => getComputedStyle(el).backgroundColor),
  ).toBe("rgb(196, 43, 28)");
  expect(await page.locator("#probe").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
    "rgb(196, 43, 28)",
  );
});

test("the Gallery maps FontIconSource and Background", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=InfoBadge");
  const badge = page.locator(".sample-frame winui-info-badge[icon-source]").first();
  await expect(badge.locator(".badge svg")).toBeVisible();
  expect(await badge.locator(".badge").evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
    "rgb(196, 43, 28)",
  );
});
