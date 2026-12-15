import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, props: Record<string, string>) {
  await page.goto("/tests/fixture.html");
  await page.evaluate((props) => {
    const el = document.createElement("winui-pager-control") as any;
    el.id = "probe";
    for (const [name, value] of Object.entries(props)) el.setAttribute(name, value);
    document.body.append(el);
  }, props);
  await page.evaluate(async () => {
    const el = document.querySelector("#probe") as HTMLElement & {
      updateComplete: Promise<unknown>;
    };
    await el.updateComplete;
  });
}

test("DisplayMode=Auto uses a combo box below ten pages", async ({ page }) => {
  await mount(page, { "page-count": "5", selected: "1" });
  await expect(page.locator("#probe winui-combo-box")).toBeVisible();
  await expect(page.locator("#probe winui-number-box")).toHaveCount(0);
  await expect(page.locator("#probe .prefix")).toHaveText("Page");
  await expect(page.locator("#probe .suffix")).toHaveText("of");
  await expect(page.locator("#probe .total")).toHaveText("5");
});

test("DisplayMode=Auto uses a number box at ten pages and above", async ({ page }) => {
  await mount(page, { "page-count": "12", selected: "3" });
  const box = page.locator("#probe winui-number-box");
  await expect(box).toBeVisible();
  await expect(page.locator("#probe winui-combo-box")).toHaveCount(0);
  expect(await box.evaluate((el: any) => el.max)).toBe(12);
  expect(await box.evaluate((el: any) => el.value)).toBe(4);
});

test("an explicit ComboBox reports the chosen page", async ({ page }) => {
  await mount(page, { "display-mode": "ComboBox", "page-count": "12", selected: "2" });
  const box = page.locator("#probe winui-combo-box");
  await box.locator("button.root").click();
  await page.locator("#probe .option").nth(6).click();
  await expect(box).toHaveAttribute("selected", "7");
  expect(await page.locator("#probe").evaluate((el: any) => el.selected)).toBe(6);
});

test("an explicit NumberBox accepts a typed page and keeps prefix/suffix/total", async ({
  page,
}) => {
  await mount(page, { "display-mode": "NumberBox", "page-count": "50", selected: "9" });
  const input = page.locator("#probe winui-number-box input");
  await input.fill("17");
  await input.press("Tab");
  expect(await page.locator("#probe").evaluate((el: any) => el.selected)).toBe(16);
  await expect(page.locator("#probe .prefix")).toHaveText("Page");
  await expect(page.locator("#probe .suffix")).toHaveText("of");
  await expect(page.locator("#probe .total")).toHaveText("50");
});

test("button visibility follows Visible, Hidden and HiddenOnEdge", async ({ page }) => {
  await mount(page, {
    "page-count": "8",
    selected: "0",
    "first-button-visibility": "Hidden",
    "previous-button-visibility": "HiddenOnEdge",
    "next-button-visibility": "Visible",
    "last-button-visibility": "Visible",
  });
  await expect(page.locator("#probe [part='first']")).toHaveCount(0);
  await expect(page.locator("#probe [part='previous']")).toHaveCount(0);
  await expect(page.locator("#probe [part='next']")).toBeVisible();
  await expect(page.locator("#probe [part='last']")).toBeVisible();
});

test("an infinite NumberOfPages leaves the value unclamped and hides last/total", async ({
  page,
}) => {
  await mount(page, { "display-mode": "NumberBox", "number-of-pages": "-1", selected: "99" });
  const box = page.locator("#probe winui-number-box");
  await expect(box).toBeVisible();
  expect(await box.evaluate((el: any) => el.value)).toBe(100);
  expect(await box.evaluate((el: any) => el.max)).toBe(Number.POSITIVE_INFINITY);
  await expect(page.locator("#probe [part='last']")).toHaveCount(0);
  await expect(page.locator("#probe .total")).toHaveCount(0);
});

test("the PagerControl samples select NumberBox and ButtonPanel", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=PagerControl");
  const box = page.locator(".sample-frame winui-pager-control winui-number-box").first();
  await expect(box).toBeVisible();
  await expect(page.locator(".sample-frame .prefix").first()).toHaveText("Page");
  await expect(page.locator(".sample-frame .suffix").first()).toHaveText("of");
  await expect(page.locator(".sample-frame .total").first()).toHaveText("12");
  const totals = await page.locator(".sample-frame .total").allTextContents();
  expect(totals).toContain("50");

  await expect(page.locator(".sample-frame winui-pager-control .panel").first()).toBeVisible();
  await expect(
    page.locator(".sample-frame winui-pager-control winui-number-box").first(),
  ).toBeVisible();
});
