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
  await mount(page, "winui-pips-pager", { "number-of-pages": "8", "selected-page-index": "7" });
  expect(await page.locator("#probe").evaluate((el: any) => el.numberOfPages)).toBe(8);
  expect(await page.locator("#probe").evaluate((el: any) => el.selectedPageIndex)).toBe(7);
  await expect(page.locator("#probe .pip")).toHaveCount(5);
  await expect(page.locator("#probe .pip").first()).toHaveAttribute("aria-setsize", "8");
  await expect(page.locator("#probe .pip").first()).toHaveAttribute("aria-label", "4");
  await expect(page.locator("#probe .pip").last()).toHaveAttribute("aria-label", "8");
  await expect(page.locator("#probe .pip[aria-current='true']")).toHaveAttribute("aria-label", "8");
});

test("the PipsPager sample renders ten pages, not an infinite source", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=PipsPager");
  const pager = page.locator('.sample-frame winui-pips-pager[number-of-pages="10"]').first();
  await expect(pager).toBeVisible();
  await expect(pager.locator(".pip").first()).toHaveAttribute("aria-setsize", "10");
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

test("plain font size, weight and alignment reach the text block", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=AccessibilityColorContrast");
  // The component manages its font styles from its attributes -- inline styles the renderer
  // used to set were wiped by its updated() -- so the XAML values arrive as attributes.
  const computed = (attribute: string, value: string, property: "fontSize" | "fontWeight") =>
    page.evaluate(
      ([name, wanted, prop]) => {
        const block = [...document.querySelectorAll(".sample-frame winui-text-block")].find(
          (el) => el.getAttribute(name) === wanted,
        );
        return block ? getComputedStyle(block)[prop] : null;
      },
      [attribute, value, property] as const,
    );
  await expect.poll(() => computed("font-size", "18", "fontSize")).toBe("18px");
  expect(await computed("font-weight", "Bold", "fontWeight")).toBe("700");

  // TextAlignment Center=0 (coretypes2.idl) renders centered.
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ProgressBar");
  await page.waitForSelector(".sample-frame");
  await page.waitForTimeout(500);
  const alignment = await page.evaluate(() => {
    const block = [...document.querySelectorAll(".sample-frame winui-text-block")].find(
      (el) => el.getAttribute("text-alignment") === "0",
    );
    return block ? getComputedStyle(block).textAlign : null;
  });
  expect(alignment).toBe("center");
});
