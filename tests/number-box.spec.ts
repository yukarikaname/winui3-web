import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, props: Record<string, string> = {}) {
  await page.goto("/tests/fixture.html");
  await page.evaluate((props) => {
    const el = document.createElement("winui-number-box");
    el.id = "probe";
    for (const [name, value] of Object.entries(props)) el.setAttribute(name, value);
    document.body.append(el);
  }, props);
  await page.evaluate(async () => await (document.querySelector("#probe") as any).updateComplete);
}

const value = (page: Page) => page.locator("#probe").evaluate((el: any) => el.value);

test("the source defaults are NaN, placeholder text and hidden spin buttons", async ({ page }) => {
  await mount(page, { placeholder: "1 + 2^2" });
  expect(Number.isNaN(await value(page))).toBe(true);
  await expect(page.locator("#probe input")).toHaveValue("");
  await expect(page.locator("#probe input")).toHaveAttribute("placeholder", "1 + 2^2");
  await expect(page.locator("#probe .spin")).toHaveCount(0);
});

test("AcceptsExpression evaluates precedence, parentheses and unary minus without eval", async ({
  page,
}) => {
  await mount(page, { "accepts-expression": "" });
  const input = page.locator("#probe input");
  for (const [expression, expected] of [
    ["1 + 2^2", 5],
    ["(1 + 2)^2", 9],
    // NumberBoxParser uses >= precedence and is therefore left-associative here.
    ["2^3^2", 64],
    ["-2^2", 4],
  ]) {
    await input.fill(expression);
    await input.press("Enter");
    expect(await value(page)).toBe(expected);
    await expect(input).toHaveValue(String(expected));
  }
});

test("an invalid expression is overwritten by the current value", async ({ page }) => {
  await mount(page, { value: "12", "accepts-expression": "" });
  const input = page.locator("#probe input");
  await input.fill("1 + broken");
  await input.press("Enter");
  expect(await value(page)).toBe(12);
  await expect(input).toHaveValue("12");
});

test("ValidationMode=Disabled retains an invalid edit without changing Value", async ({ page }) => {
  await mount(page, { value: "12", "validation-mode": "Disabled" });
  const input = page.locator("#probe input");
  await input.fill("broken");
  await input.press("Enter");
  expect(await value(page)).toBe(12);
  await expect(input).toHaveValue("broken");
});

test("division by zero produces the source NaN value", async ({ page }) => {
  await mount(page, { value: "12", "accepts-expression": "" });
  const input = page.locator("#probe input");
  await input.fill("1 / 0");
  await input.press("Enter");
  expect(Number.isNaN(await value(page))).toBe(true);
  await expect(input).toHaveValue("");
});

test("SmallChange and LargeChange drive arrows and page keys with clamping", async ({ page }) => {
  await mount(page, {
    value: "10",
    min: "0",
    max: "115",
    "small-change": "10",
    "large-change": "100",
  });
  const input = page.locator("#probe input");
  await input.press("ArrowUp");
  expect(await value(page)).toBe(20);
  await input.press("PageUp");
  expect(await value(page)).toBe(115);
  await input.press("PageDown");
  expect(await value(page)).toBe(15);
  await input.press("ArrowDown");
  expect(await value(page)).toBe(5);
  await input.press("ArrowDown");
  expect(await value(page)).toBe(0);
});

test("Inline shows both buttons and Compact reveals them from its indicator", async ({ page }) => {
  await mount(page, { value: "10", "spin-button-placement-mode": "Inline" });
  await expect(page.locator("#probe .buttons.inline")).toBeVisible();
  expect(
    await page.locator("#probe .buttons.inline").evaluate((el) => getComputedStyle(el).width),
  ).toBe("72px");

  await mount(page, { value: "10", "spin-button-placement-mode": "Compact", "small-change": "10" });
  await expect(page.locator("#probe .buttons.compact")).toBeHidden();
  await page.locator("#probe .compact-toggle").click();
  await expect(page.locator("#probe .buttons.compact")).toBeVisible();
  await page.locator("#probe [part='up']").click();
  expect(await value(page)).toBe(20);
});

test("spin buttons disable at the bounds and wheel steps a focused field", async ({ page }) => {
  await mount(page, { value: "10", min: "0", max: "10", "spin-button-placement-mode": "Inline" });
  await expect(page.locator("#probe [part='up']")).toBeDisabled();
  await expect(page.locator("#probe [part='down']")).toBeEnabled();
  const input = page.locator("#probe input");
  await input.focus();
  await input.hover();
  await page.mouse.wheel(0, 100);
  expect(await value(page)).toBe(9);
});

test("the Gallery maps expression, SmallChange and Compact placement", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=NumberBox");
  const expression = page.locator(".sample-frame winui-number-box[accepts-expression]").first();
  await expect(expression.locator("input")).toHaveValue("");
  await expect(expression.locator("input")).toHaveAttribute("placeholder", "1 + 2^2");
  await expect(expression.locator(".header")).toHaveText("Enter an expression:");
  const compact = page
    .locator('.sample-frame winui-number-box[spin-button-placement-mode="Compact"]')
    .first();
  await expect(compact).toHaveAttribute("small-change", "10");
  await expect(compact).toHaveAttribute("large-change", "100");
  await compact.locator(".compact-toggle").click();
  await compact.locator("[part='up']").click();
  expect(await compact.evaluate((el: any) => el.value)).toBe(20);
});
