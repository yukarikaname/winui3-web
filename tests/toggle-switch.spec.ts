import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, props: Record<string, string> = {}) {
  await page.goto("/tests/fixture.html");
  await page.evaluate((props) => {
    const el = document.createElement("winui-toggle-switch");
    el.id = "probe";
    for (const [name, value] of Object.entries(props)) el.setAttribute(name, value);
    document.body.append(el);
  }, props);
  await page.evaluate(async () => await (document.querySelector("#probe") as any).updateComplete);
}

const opacity = (page: Page, part: string) =>
  page.locator("#probe " + part).evaluate((el) => getComputedStyle(el).opacity);

test("OnContent and OffContent swap without changing the content width", async ({ page }) => {
  await mount(page, { "on-content": "Working", "off-content": "Do work" });
  expect(await opacity(page, ".state-off")).toBe("1");
  expect(await opacity(page, ".state-on")).toBe("0");
  await expect(page.locator("#probe .state-off")).toHaveAttribute("aria-hidden", "false");
  await expect(page.locator("#probe .state-on")).toHaveAttribute("aria-hidden", "true");
  const before = await page.locator("#probe .state-content").boundingBox();

  await page.locator("#probe button").click();
  expect(await opacity(page, ".state-off")).toBe("0");
  expect(await opacity(page, ".state-on")).toBe("1");
  const after = await page.locator("#probe .state-content").boundingBox();
  expect(after!.width).toBe(before!.width);
  // Both presenters occupy the same template cell, as OnContentPresenter and OffContentPresenter do.
  const cells = await page.locator("#probe .state-content > span").evaluateAll((els) =>
    els.map((el) => ({
      area: getComputedStyle(el).gridArea,
      opacity: getComputedStyle(el).opacity,
    })),
  );
  expect(cells).toEqual([
    { area: "1 / 1", opacity: "0" },
    { area: "1 / 1", opacity: "1" },
  ]);
});

test("the default content follows the switch state", async ({ page }) => {
  await mount(page);
  await expect(page.locator("#probe .state-off")).toHaveText("Off");
  await page.locator("#probe button").click();
  await expect(page.locator("#probe .state-on")).toHaveText("On");
  expect(await opacity(page, ".state-on")).toBe("1");
});

test("Header uses the source 4px bottom margin", async ({ page }) => {
  await mount(page, { header: "Toggle work" });
  await expect(page.locator("#probe .header")).toHaveText("Toggle work");
  expect(
    await page.locator("#probe .header").evaluate((el) => getComputedStyle(el).marginBottom),
  ).toBe("4px");
});

test("the Gallery sample starts on Working and toggles to Do work", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ToggleSwitch");
  const toggle = page.locator('.sample-frame winui-toggle-switch[on-content="Working"]').first();
  await expect(toggle).toHaveAttribute("checked", "");
  await expect(toggle.locator(".header")).toHaveText("Toggle work");
  expect(await toggle.locator(".state-on").evaluate((el) => getComputedStyle(el).opacity)).toBe(
    "1",
  );
  await toggle.locator("button").click();
  expect(await toggle.locator(".state-off").evaluate((el) => getComputedStyle(el).opacity)).toBe(
    "1",
  );
});
