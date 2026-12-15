import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, tag: string, props: Record<string, string>) {
  await page.goto("/tests/fixture.html");
  await page.evaluate(
    ({ tag, props }) => {
      const el = document.createElement(tag);
      el.id = "probe";
      for (const [name, value] of Object.entries(props)) el.setAttribute(name, value);
      document.body.append(el);
    },
    { tag, props },
  );
  await page.evaluate(async () => {
    const el = document.querySelector("#probe") as HTMLElement & {
      updateComplete: Promise<unknown>;
    };
    await el.updateComplete;
  });
}

test("CalendarDatePicker shows PlaceholderText until a date is picked", async ({ page }) => {
  await mount(page, "winui-calendar-date-picker", { "placeholder-text": "Pick a date" });
  await expect(page.locator("#probe .field")).toContainText("Pick a date");
  await page.locator("#probe .field").click();
  const day = page.locator("#probe winui-calendar-view .day:not([disabled])").first();
  await day.click();
  await expect(page.locator("#probe .field")).not.toContainText("Pick a date");
});

test("RatingControl renders its caption in the caption text style", async ({ page }) => {
  await mount(page, "winui-rating-control", { caption: "(3856)" });
  const caption = page.locator("#probe .caption");
  await expect(caption).toHaveText("(3856)");
  expect(await caption.evaluate((el) => getComputedStyle(el).fontSize)).toBe("12px");
  expect(await caption.evaluate((el) => getComputedStyle(el).marginRight)).toBe("20px");
});

test("PipsPager accepts NumberOfPages from the sample", async ({ page }) => {
  await mount(page, "winui-pips-pager", { "number-of-pages": "8", selected: "2" });
  await expect(page.locator("#probe .pip")).toHaveCount(5);
  await expect(page.locator("#probe .pip").first()).toHaveAttribute("aria-label", "1");
  await page.locator("#probe .pip").nth(4).click();
  // Selecting page 5 centres the five-pip window on it.
  await expect(page.locator("#probe .pip[aria-current='true']")).toHaveAttribute("aria-label", "5");
  await expect(page.locator("#probe .pip")).toHaveCount(5);
});

test("the samples carry PlaceholderText and Caption", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=CalendarDatePicker");
  await expect(
    page.locator(".sample-frame winui-calendar-date-picker .field").first(),
  ).toContainText("Pick a date");

  await page.goto("/index.html?w=1200&h=800&theme=light&page=RatingControl");
  await expect(page.locator(".sample-frame winui-rating-control .caption").first()).toBeVisible();
});
