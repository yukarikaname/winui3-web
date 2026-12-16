import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page) {
  await page.goto("/tests/fixture.html");
  await page.evaluate(() => {
    const pivot = document.createElement("winui-pivot") as any;
    pivot.id = "probe";
    for (const heading of ["All", "Unread", "Flagged", "Urgent"]) {
      const item = document.createElement("winui-pivot-item");
      item.setAttribute("header", heading);
      item.textContent = heading + " content";
      pivot.append(item);
    }
    document.body.append(pivot);
  });
  await page.evaluate(async () => await (document.querySelector("#probe") as any).updateComplete);
}

test("Header, Items, SelectedIndex and SelectedItem share one selection", async ({ page }) => {
  await mount(page);
  await expect(page.locator("#probe .header").first()).toHaveText("All");
  expect(await page.locator("#probe").evaluate((el: any) => el.items.length)).toBe(4);
  expect(await page.locator("#probe").evaluate((el: any) => el.selectedItem.header)).toBe("All");
  await page.locator("#probe").evaluate(async (el: any) => {
    el.selectedIndex = 2;
    await el.updateComplete;
  });
  expect(await page.locator("#probe").evaluate((el: any) => el.selectedItem.header)).toBe(
    "Flagged",
  );
  await page.locator("#probe").evaluate(async (el: any) => {
    el.selectedItem = el.items[1];
    await el.updateComplete;
  });
  expect(await page.locator("#probe").evaluate((el: any) => el.selectedIndex)).toBe(1);
  const visibility = await page
    .locator("#probe winui-pivot-item")
    .evaluateAll((items) => items.map((item) => item.hidden));
  expect(visibility).toEqual([true, false, true, true]);
});

test("invalid selection is rejected without changing the current item", async ({ page }) => {
  await mount(page);
  const result = await page.locator("#probe").evaluate((el: any) => {
    const errors: boolean[] = [];
    for (const set of [
      () => (el.selectedIndex = 9),
      () => (el.selectedItem = document.createElement("winui-pivot-item")),
    ]) {
      try {
        set();
        errors.push(false);
      } catch (error) {
        errors.push(error instanceof RangeError);
      }
    }
    return { errors, index: el.selectedIndex, heading: el.selectedItem.header };
  });
  expect(result).toEqual({ errors: [true, true], index: 0, heading: "All" });
});

test("replacing Items clamps selection and renders the new collection", async ({ page }) => {
  await mount(page);
  await page.locator("#probe").evaluate(async (el: any) => {
    el.selectedIndex = 3;
    const replacement = ["First", "Second"].map((heading) => {
      const item = document.createElement("winui-pivot-item");
      item.setAttribute("header", heading);
      item.textContent = heading;
      return item;
    });
    el.items = replacement;
    await el.updateComplete;
  });
  await expect(page.locator("#probe .header")).toHaveCount(2);
  expect(await page.locator("#probe").evaluate((el: any) => el.selectedIndex)).toBe(1);
  await expect(page.locator("#probe winui-pivot-item").nth(1)).toBeVisible();
});

test("RTL swaps arrows and static headers do not wrap", async ({ page }) => {
  await mount(page);
  await page.evaluate(() => (document.documentElement.dir = "rtl"));
  await page.locator("#probe .header").first().focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#probe .header").nth(1)).toHaveAttribute("aria-selected", "true");
  await page.evaluate(() => (document.documentElement.dir = "ltr"));
  await page.locator("#probe").evaluate(async (el: any) => {
    el.selectedIndex = 3;
    el.isHeaderItemsCarouselEnabled = false;
    await el.updateComplete;
  });
  await page.locator("#probe .header").nth(3).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#probe .header").nth(3)).toHaveAttribute("aria-selected", "true");
  await page.locator("#probe").evaluate(async (el: any) => {
    el.selectedIndex = 0;
    await el.updateComplete;
  });
  await page.locator("#probe .header").first().focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#probe .header").first()).toHaveAttribute("aria-selected", "true");
});

test("the Gallery renders Pivot Headers and selectable content", async ({ page }) => {
  await page.goto("/index.html?page=Pivot");
  const pivot = page.locator(".sample-frame winui-pivot");
  await pivot.waitFor();
  await expect(pivot.locator(".header").first()).toHaveText("All");
  await pivot.locator(".header").nth(1).click();
  await expect(pivot.locator(".header").nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(pivot.locator("winui-pivot-item").nth(1)).toBeVisible();
});
