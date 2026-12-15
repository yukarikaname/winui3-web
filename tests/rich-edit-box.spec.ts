import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, props: Record<string, string> = {}) {
  await page.goto("/tests/fixture.html");
  await page.evaluate((props) => {
    const el = document.createElement("winui-rich-edit-box");
    el.id = "probe";
    for (const [name, value] of Object.entries(props)) el.setAttribute(name, value);
    document.body.append(el);
  }, props);
  await page.evaluate(async () => await (document.querySelector("#probe") as any).updateComplete);
}

test("AcceptsReturn controls whether Enter inserts a rich-text block", async ({ page }) => {
  await mount(page);
  expect(
    await page.locator("#probe .root").evaluate((el) => {
      const event = new KeyboardEvent("keydown", { key: "Enter", cancelable: true });
      el.dispatchEvent(event);
      return event.defaultPrevented;
    }),
  ).toBe(true);
  await mount(page, { "accepts-return": "" });
  expect(
    await page.locator("#probe .root").evaluate((el) => {
      const event = new KeyboardEvent("keydown", { key: "Enter", cancelable: true });
      el.dispatchEvent(event);
      return event.defaultPrevented;
    }),
  ).toBe(false);
});

test("FontFamily, FontSize and spellcheck reach the rich editor", async ({ page }) => {
  await mount(page, {
    "font-family": "Consolas",
    "font-size": "12",
    "is-spell-check-enabled": "false",
  });
  const root = page.locator("#probe .root");
  await expect(root).toHaveAttribute("spellcheck", "false");
  expect(await root.evaluate((el) => getComputedStyle(el).fontFamily)).toBe("Consolas");
  expect(await root.evaluate((el) => getComputedStyle(el).fontSize)).toBe("12px");
});

test("ScrollBarVisibility controls each overflow axis", async ({ page }) => {
  await mount(page, {
    "horizontal-scroll-bar-visibility": "Hidden",
    "vertical-scroll-bar-visibility": "Visible",
  });
  const root = page.locator("#probe .root");
  expect(await root.evaluate((el) => getComputedStyle(el).overflowX)).toBe("auto");
  expect(await root.evaluate((el) => getComputedStyle(el).overflowY)).toBe("scroll");
  await page.locator("#probe").evaluate(async (el: any) => {
    el.horizontalScrollBarVisibility = "Disabled";
    el.verticalScrollBarVisibility = "Hidden";
    await el.updateComplete;
  });
  expect(await root.evaluate((el) => getComputedStyle(el).overflowX)).toBe("hidden");
  expect(await root.evaluate((el) => getComputedStyle(el).scrollbarWidth)).toBe("auto");
  await page.locator("#probe").evaluate(async (el: any) => {
    el.horizontalScrollBarVisibility = "Hidden";
    await el.updateComplete;
  });
  expect(await root.evaluate((el) => getComputedStyle(el).scrollbarWidth)).toBe("none");
});

test("setting value after mount updates the rich-text document", async ({ page }) => {
  await mount(page);
  await page.locator("#probe").evaluate(async (el: any) => {
    el.value = "<strong>Formatted</strong>";
    await el.updateComplete;
  });
  await expect(page.locator("#probe .root strong")).toHaveText("Formatted");
});

test("the ScratchPad and RichEditBox samples map their source properties", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ScratchPad");
  const scratch = page.locator(".sample-frame winui-rich-edit-box").first();
  await expect(scratch).toHaveAttribute("accepts-return", "");
  await expect(scratch.locator(".root")).toHaveAttribute("spellcheck", "false");
  expect(await scratch.locator(".root").evaluate((el) => getComputedStyle(el).fontFamily)).toBe(
    "Consolas",
  );
  expect(await scratch.locator(".root").evaluate((el) => getComputedStyle(el).fontSize)).toBe(
    "12px",
  );
  expect(await scratch.locator(".root").evaluate((el) => getComputedStyle(el).overflowX)).toBe(
    "auto",
  );

  await page.goto("/index.html?w=1200&h=800&theme=light&page=RichEditBox");
  const editor = page.locator('.sample-frame winui-rich-edit-box[font-size="16"]').first();
  await expect(editor).toBeVisible();
  expect(await editor.locator(".root").evaluate((el) => getComputedStyle(el).fontSize)).toBe(
    "16px",
  );
});
