import { test, expect, type Page, type Locator } from "@playwright/test";

async function open(page: Page) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ItemsRepeater");
  await expect(page.locator('[data-x-name="repeater"] .repeater-item')).toHaveCount(3);
}

async function choose(combo: Locator, name: string) {
  await combo.locator(".root").click();
  await expect(combo.locator(".root")).toHaveAttribute("aria-expanded", "true");
  await combo.getByRole("option", { name, exact: true }).click();
}

test("Bar items add, remove and swap all three source templates", async ({ page }) => {
  await open(page);
  const repeater = page.locator('[data-x-name="repeater"]');
  const items = repeater.locator(".repeater-item");
  await expect(items.locator(".x-repeater-bar-value").first()).toHaveCSS("width", "300px");
  await page.locator('[data-x-name="AddBtn"]').click();
  await expect(items).toHaveCount(4);
  await expect(items.locator(".x-repeater-bar-value").nth(3)).toHaveCSS("width", "197px");
  await page.locator('[data-x-name="DeleteBtn"]').click();
  await expect(items).toHaveCount(3);
  await expect(items.locator(".x-repeater-bar-value").first()).toHaveCSS("width", "25px");

  await page.locator('[data-x-name="HStackBtn"]').click();
  await expect(repeater).toHaveAttribute("layout", "horizontal");
  await expect(items.locator('[data-template="VerticalBarTemplate"]')).toHaveCount(3);
  await expect(items.locator(".x-repeater-bar-value").first()).toHaveCSS("height", "6.25px");

  await page.locator('[data-x-name="HGridBtn"]').click();
  await expect(repeater).toHaveAttribute("layout", "uniform-grid");
  await expect(items.locator('[data-template="CircularTemplate"]')).toHaveCount(3);
  const positions = await items.evaluateAll((elements) =>
    elements.map((element) => ({
      left: (element as HTMLElement).style.left,
      top: (element as HTMLElement).style.top,
    })),
  );
  expect(positions[0].top).toBe("0px");
  expect(positions[0].left).not.toBe(positions[1].left);

  for (let index = 0; index < 3; index++) await page.locator('[data-x-name="DeleteBtn"]').click();
  await expect(items).toHaveCount(0);
  await expect(page.locator('[data-x-name="DeleteBtn"]')).toHaveAttribute("disabled", "");
  await page.locator('[data-x-name="AddBtn"]').click();
  await expect(items).toHaveCount(1);
  await expect(page.locator('[data-x-name="DeleteBtn"]')).not.toHaveAttribute("disabled", "");
});

test("ActivityFeed alternates wide tiles and UniformGrid virtualizes complete rows", async ({
  page,
}) => {
  await open(page);
  const repeater = page.locator('[data-x-name="repeater2"]');
  const items = repeater.locator(".repeater-item");
  await expect(items.first()).toHaveText("0");
  expect(await items.count()).toBeLessThan(500);
  const widths = await items.evaluateAll((elements) =>
    elements.slice(0, 6).map((element) => (element as HTMLElement).style.width),
  );
  expect(widths[0]).toBe(widths[1]);
  expect(Number.parseFloat(widths[2])).toBeGreaterThan(Number.parseFloat(widths[0]));
  expect(Number.parseFloat(widths[3])).toBeGreaterThan(Number.parseFloat(widths[4]));
  expect(widths[4]).toBe(widths[5]);

  await repeater
    .locator("xpath=ancestor::*[contains(@class,'x-example')]")
    .locator("winui-radio-button[tag='UniformGridLayout2']")
    .click();
  await expect(repeater).toHaveAttribute("layout", "uniform-grid");
  await expect(repeater).toHaveAttribute("data-layout", "UniformGridLayout2");
  const gridWidths = await items.evaluateAll((elements) =>
    elements.slice(0, 4).map((element) => (element as HTMLElement).style.width),
  );
  expect(new Set(gridWidths).size).toBe(1);
  const scroller = page.locator('[data-x-name="scrollViewer"]');
  await scroller.evaluate((element) => {
    element.scrollTop = 6000;
    element.dispatchEvent(new Event("scroll"));
  });
  await expect
    .poll(async () => Number(await items.first().getAttribute("data-index")))
    .toBeGreaterThan(0);
  expect(await items.count()).toBeLessThan(500);
});

test("FlowLayout scrolls by rows, applies alignment and spacing, and reports realized items", async ({
  page,
}) => {
  await open(page);
  const repeater = page.locator('[data-x-name="FlowRepeater"]');
  const items = repeater.locator(".repeater-item");
  await expect(items).toHaveCount(25);
  await expect(items.first()).toHaveText("Item 1");
  await expect(page.locator('[data-x-name="RealizedCountText"]')).toHaveText(
    "Realized elements: 25 of 500",
  );
  const scroller = page.locator('[data-x-name="FlowScrollViewer"]');
  await scroller.evaluate((element) => {
    element.scrollTop = 720;
    element.dispatchEvent(new Event("scroll"));
  });
  await expect(items.first()).toHaveText("Item 51");
  await expect(items).toHaveCount(25);
  await scroller.evaluate((element) => (element.scrollTop = 0));
  await expect(items.first()).toHaveText("Item 1");

  const example = repeater.locator("xpath=ancestor::*[contains(@class,'x-example')]");
  const combo = example.locator(".x-example-options winui-combo-box");
  await choose(combo, "Center");
  await expect
    .poll(async () => (await items.first().getAttribute("style")) ?? "")
    .toContain("left:4px");
  const sliders = example.locator(".x-example-options winui-slider");
  await sliders.nth(0).evaluate((element: any) => {
    element.value = 16;
    element.dispatchEvent(new CustomEvent("input"));
  });
  await expect
    .poll(async () => (await items.nth(1).getAttribute("style")) ?? "")
    .toContain("left:156px");
  await sliders.nth(1).evaluate((element: any) => {
    element.value = 20;
    element.dispatchEvent(new CustomEvent("input"));
  });
  await expect
    .poll(async () => (await items.nth(4).getAttribute("style")) ?? "")
    .toContain("top:84px");
});

test("Vertical FlowLayout wraps into columns and scrolls horizontally", async ({ page }) => {
  await open(page);
  const repeater = page.locator('[data-x-name="FlowRepeater"]');
  const items = repeater.locator(".repeater-item");
  const example = repeater.locator("xpath=ancestor::*[contains(@class,'x-example')]");
  await example.locator("winui-radio-button[tag='Vertical']").click();
  await expect(repeater).toHaveAttribute("orientation", "Vertical");
  await expect(items.nth(3)).toHaveAttribute("style", /top:216px/);
  await expect(items.nth(4)).toHaveAttribute("style", /left:104px/);
  const scroller = page.locator('[data-x-name="FlowScrollViewer"]');
  await scroller.evaluate((element) => {
    element.scrollLeft = 416;
    element.dispatchEvent(new Event("scroll"));
  });
  await expect(items.first()).toHaveText("Item 17");
});

test("template selectors and nested repeaters preserve every source item", async ({ page }) => {
  await open(page);
  const mixed = page.locator('[data-x-name="MixedTypeRepeater"]');
  await expect(mixed.locator(".repeater-item")).toHaveCount(9);
  await expect(mixed.locator(".x-repeater-integer")).toHaveCount(5);
  await expect(mixed.locator(".x-repeater-string")).toHaveCount(4);
  await expect(mixed.locator(".repeater-item").nth(2)).toHaveAttribute("style", /top:0px/);
  await expect(mixed.locator(".repeater-item").nth(3)).toHaveAttribute("style", /top:200px/);
  await expect(mixed.locator(".repeater-item").nth(2)).not.toHaveAttribute("style", /left:0px/);

  const outer = page.locator('[data-x-name="outerRepeater"]');
  await expect(outer.locator(":scope > .items > .repeater-item")).toHaveCount(4);
  await expect(outer.locator(".x-repeater-nested")).toHaveCount(4);
  await expect(outer.locator(".x-repeater-nested").first().locator(".repeater-item")).toHaveCount(
    7,
  );
  await expect(outer).toContainText("Watermelon");
  await expect(outer).toContainText("Chickpeas");
});

test("animated colors select, scale and realize Home/End keyboard targets", async ({ page }) => {
  await open(page);
  const repeater = page.locator('[data-x-name="animatedScrollRepeater"]');
  const blue = repeater.locator('winui-button[data-color="Blue"]');
  await blue.focus();
  await expect
    .poll(async () => (await blue.evaluate((element) => element.style.transform)) || "")
    .toContain("scale(");
  await blue.click();
  await expect(page.locator('[data-x-name="colorRectangle"]')).toHaveCSS(
    "background-color",
    "rgb(0, 0, 255)",
  );
  await expect(blue).toHaveAttribute("aria-label", "Blue , selected");
  await blue.press("End");
  const last = repeater.locator('winui-button[data-color="DarkKhaki"]');
  await expect(last).toBeFocused();
  await last.click();
  await expect(page.locator('[data-x-name="colorRectangle"]')).toHaveCSS(
    "background-color",
    "rgb(189, 183, 107)",
  );
  await last.press("Home");
  await expect(blue).toBeFocused();
});

test("recipe masonry filters, sorts and virtualizes measured variable-height items", async ({
  page,
}) => {
  await open(page);
  const repeater = page.locator('[data-x-name="VariedImageSizeRepeater"]');
  await expect(repeater).toHaveAttribute("data-result-count", "1000");
  const items = repeater.locator(".x-recipe-item");
  /* Virtualized items realize and the masonry surface grows as image heights measure in;
     a loaded runner needs retries before both are true. */
  await expect.poll(async () => items.count()).toBeGreaterThan(0);
  expect(await items.count()).toBeLessThan(100);
  await expect(items.first()).toHaveAttribute("data-key", "0");
  await expect
    .poll(async () =>
      Number.parseFloat(
        await repeater.locator(".x-recipe-surface").evaluate((el) => el.style.height),
      ),
    )
    .toBeGreaterThan(600);

  const input = page.locator('[data-x-name="FilterRecipes"]');
  await input.evaluate((element: any) => {
    element.value = "Garlic";
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect(repeater.locator(".x-recipe-announcer")).toHaveText(
    /Filtered recipes, \d+ results\./,
  );
  const expected = await page.evaluate(async () => {
    const path = "/demo/items-repeater-data.generated.ts";
    const { itemsRepeaterData } = await import(/* @vite-ignore */ path);
    const filtered = itemsRepeaterData.recipes.filter((recipe: any) =>
      recipe.Ingredients.toLocaleLowerCase().includes("garlic"),
    );
    return {
      count: filtered.length,
      max: Math.max(...filtered.map((recipe: any) => recipe.IngList.length)),
    };
  });
  await expect(repeater).toHaveAttribute("data-result-count", String(expected.count));
  const ingredientCounts = async () =>
    (await repeater
      .locator(".x-repeater-recipe")
      .evaluateAll((elements) =>
        elements.map((element) => Number((element as HTMLElement).dataset.ingredients)),
      )) as number[];
  const ascending = await ingredientCounts();
  expect(ascending).toEqual([...ascending].sort((left, right) => left - right));
  const example = repeater.locator("xpath=ancestor::*[contains(@class,'x-example')]");
  await example.locator("winui-button").filter({ hasText: "Most to least" }).click();
  await expect.poll(async () => (await ingredientCounts())[0]).toBe(expected.max);
  const descending = await ingredientCounts();
  expect(descending).toEqual([...descending].sort((left, right) => right - left));

  const scroller = repeater.locator("xpath=..");
  /* VariedImageSizeLayout grows its extent as new heights are measured; scroll in real steps.
     A loaded runner can assign scrollTop before the surface is tall enough, and WebKit clamps
     the assignment to the extent known at that moment -- so each step retries until the
     scroller actually reached min(target, the largest offset the extent allows). */
  for (const top of [600, 1200, 2000]) {
    await expect
      .poll(async () =>
        scroller.evaluate((element, value) => {
          element.scrollTop = value;
          element.dispatchEvent(new Event("scroll"));
          const max = Math.max(0, element.scrollHeight - element.clientHeight);
          return element.scrollTop >= Math.min(value, max) - 1;
        }, top),
      )
      .toBe(true);
  }
  await expect
    .poll(async () => Number(await items.first().getAttribute("data-index")))
    .toBeGreaterThan(0);
  expect(await items.count()).toBeLessThan(100);
});

test("ItemsRepeater Source code shows its actual TypeScript binding", async ({ page }) => {
  await open(page);
  const expander = page.locator(".x-example winui-expander").first();
  await expander.evaluate((element) => element.setAttribute("expanded", ""));
  const body = expander.locator(".x-code-body");
  await expect(body).toContainText("bindItemsRepeaterSample");
  await expect(expander.locator(".x-code-tab")).toHaveText(["TypeScript"]);
});
