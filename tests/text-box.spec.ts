import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, props: Record<string, string> = {}) {
  await page.goto("/tests/fixture.html");
  await page.evaluate((props) => {
    const el = document.createElement("winui-text-box");
    el.id = "probe";
    for (const [name, value] of Object.entries(props)) el.setAttribute(name, value);
    document.body.append(el);
  }, props);
  await page.evaluate(async () => await (document.querySelector("#probe") as any).updateComplete);
}

test("the default is a single-line input", async ({ page }) => {
  await mount(page, { placeholder: "Name" });
  await expect(page.locator("#probe input")).toHaveCount(1);
  await expect(page.locator("#probe textarea")).toHaveCount(0);
});

test("the text properties and IsReadOnly reach the editable element", async ({ page }) => {
  await mount(page, {
    value: "Read me",
    "character-spacing": "200",
    "font-family": "Arial",
    "font-size": "24",
    "font-style": "Italic",
    "is-read-only": "",
  });
  const input = page.locator("#probe input");
  await expect(input).toHaveAttribute("readonly", "");
  const style = await input.evaluate((el) => {
    const style = getComputedStyle(el);
    return {
      family: style.fontFamily,
      size: style.fontSize,
      style: style.fontStyle,
      spacing: style.letterSpacing,
    };
  });
  expect(style).toEqual({ family: "Arial", size: "24px", style: "italic", spacing: "4.8px" });
});

test("AcceptsReturn creates a growing textarea with wrapping, spelling and selection color", async ({
  page,
}) => {
  await mount(page, {
    "accepts-return": "",
    "is-spell-check-enabled": "",
    "selection-highlight-color": "Green",
    "text-wrapping": "Wrap",
  });
  const field = page.locator("#probe textarea");
  await expect(field).toHaveAttribute("spellcheck", "true");
  const before = await field.evaluate((el) => el.getBoundingClientRect().height);
  await field.fill("first\nsecond\nthird");
  await expect(field).toHaveValue("first\nsecond\nthird");
  const after = await field.evaluate((el) => ({
    height: el.getBoundingClientRect().height,
    wrap: getComputedStyle(el).whiteSpace,
    selection: getComputedStyle(el, "::selection").backgroundColor,
  }));
  expect(after.height).toBeGreaterThan(before);
  expect(after.wrap).toBe("pre-wrap");
  expect(after.selection).toBe("rgb(0, 128, 0)");
});

test("CustomTextBoxTemplate uses the published Edit icon and padding", async ({ page }) => {
  await mount(page, { template: "CustomTextBoxTemplate", header: "Enter text here" });
  await expect(page.locator("#probe .header")).toHaveText("Enter text here");
  await expect(page.locator("#probe .leading svg")).toBeVisible();
  expect(
    await page.locator("#probe .root").evaluate((el) => getComputedStyle(el).borderTopWidth),
  ).toBe("2px");
  expect(
    await page.locator("#probe .root").evaluate((el) => getComputedStyle(el).paddingLeft),
  ).toBe("4px");
  expect(
    await page.locator("#probe input").evaluate((el) => getComputedStyle(el).paddingLeft),
  ).toBe("8px");
});

test("the TextBox samples map typography and multi-line properties", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=TextBox");
  const custom = page.locator('.sample-frame winui-text-box[font-family="Arial"]').first();
  await expect(custom.locator("input")).toHaveAttribute("readonly", "");
  expect(await custom.locator("input").evaluate((el) => getComputedStyle(el).fontSize)).toBe(
    "24px",
  );
  const multiline = page.locator(".sample-frame winui-text-box[accepts-return]").first();
  await expect(multiline.locator("textarea")).toHaveAttribute("spellcheck", "true");
  expect(
    await multiline
      .locator("textarea")
      .evaluate((el) => getComputedStyle(el, "::selection").backgroundColor),
  ).toBe("rgb(0, 128, 0)");
});

test("the Templates sample selects the ported named template", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=Templates");
  const box = page
    .locator('.sample-frame winui-text-box[template="CustomTextBoxTemplate"]')
    .first();
  await expect(box).toBeVisible();
  await expect(box.locator(".header")).toHaveText("Enter text here");
  await expect(box.locator(".leading svg")).toBeVisible();
});
