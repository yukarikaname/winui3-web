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
  await page.evaluate(async () => await (document.querySelector("#probe") as any).updateComplete);
}

const day = (page: Page, date: string, root = "#probe") =>
  page.locator(`${root} .day[data-date="${date}"]`);

test("SelectionMode=None clears and prevents selection", async ({ page }) => {
  await mount(page, "winui-calendar-view", { value: "2026-11-15", "selection-mode": "None" });
  await expect(page.locator('#probe .day[data-selected="true"]')).toHaveCount(0);
  await day(page, "2026-11-16").click();
  expect(await page.locator("#probe").evaluate((el: any) => el.value)).toBe("");
  await expect(page.locator('#probe .day[data-selected="true"]')).toHaveCount(0);
});

test("Single replaces the date and a second click deselects it", async ({ page }) => {
  await mount(page, "winui-calendar-view", { value: "2026-11-15", "selection-mode": "Single" });
  await day(page, "2026-11-16").click();
  expect(await page.locator("#probe").evaluate((el: any) => el.value)).toBe("2026-11-16");
  await expect(page.locator('#probe .day[data-selected="true"]')).toHaveCount(1);

  await page.evaluate(() => {
    (document.querySelector("#probe") as any).lastSelection = null;
    document.querySelector("#probe")!.addEventListener("selected-dates-change", (event: any) => {
      (document.querySelector("#probe") as any).lastSelection = event.detail;
    });
  });
  await day(page, "2026-11-16").click();
  expect(await page.locator("#probe").evaluate((el: any) => el.value)).toBe("");
  expect(await page.locator("#probe").evaluate((el: any) => el.lastSelection)).toEqual({
    addedDates: [],
    removedDates: ["2026-11-16"],
  });
  await expect(page.locator('#probe .day[data-selected="true"]')).toHaveCount(0);
  await expect(page.locator("#probe .title")).toHaveText("November 2026");
});

test("Multiple toggles dates independently", async ({ page }) => {
  await mount(page, "winui-calendar-view", { value: "2026-11-15", "selection-mode": "Multiple" });
  await day(page, "2026-11-16").click();
  expect(await page.locator("#probe").evaluate((el: any) => el.selectedDates)).toEqual([
    "2026-11-15",
    "2026-11-16",
  ]);
  await expect(page.locator('#probe .day[data-selected="true"]')).toHaveCount(2);
  await day(page, "2026-11-15").click();
  expect(await page.locator("#probe").evaluate((el: any) => el.selectedDates)).toEqual([
    "2026-11-16",
  ]);
});

test("Multiple to Single keeps the first date and None clears it", async ({ page }) => {
  await mount(page, "winui-calendar-view", { value: "2026-11-15", "selection-mode": "Multiple" });
  await day(page, "2026-11-16").click();
  await page.locator("#probe").evaluate(async (el: any) => {
    el.selectionMode = "Single";
    await el.updateComplete;
  });
  expect(await page.locator("#probe").evaluate((el: any) => el.selectedDates)).toEqual([
    "2026-11-15",
  ]);
  await expect(page.locator('#probe .day[data-selected="true"]')).toHaveCount(1);
  await page.locator("#probe").evaluate(async (el: any) => {
    el.selectionMode = "None";
    await el.updateComplete;
  });
  expect(await page.locator("#probe").evaluate((el: any) => el.selectedDates)).toEqual([]);
  expect(await page.locator("#probe").evaluate((el: any) => el.value)).toBe("");
});

test("CalendarDatePicker stays open and keeps its field date on deselection", async ({ page }) => {
  await mount(page, "winui-calendar-date-picker", { value: "2026-11-15" });
  await page.locator("#probe > .field").click();
  await day(page, "2026-11-16").click();
  await expect(page.locator("#probe .flyout")).toBeHidden();
  expect(await page.locator("#probe").evaluate((el: any) => el.value)).toBe("2026-11-16");

  await page.locator("#probe > .field").click();
  await day(page, "2026-11-16").click();
  await expect(page.locator("#probe .flyout")).toBeVisible();
  expect(await page.locator("#probe").evaluate((el: any) => el.value)).toBe("2026-11-16");
});

test("the Gallery maps SelectionMode=Single", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=CalendarView");
  await expect(
    page.locator('.sample-frame winui-calendar-view[selection-mode="single"]').first(),
  ).toBeVisible();
});

test("the group label and out-of-scope marking follow their switches", async ({ page }) => {
  await mount(page, "winui-calendar-view", { value: "2026-11-15", "selection-mode": "Single" });
  await expect(page.locator("#probe .title")).toHaveText("November 2026");
  expect(await page.locator('#probe .day[data-outside="true"]').count()).toBeGreaterThan(0);
  await page.locator("#probe").evaluate(async (el: any) => {
    el.isGroupLabelVisible = false;
    el.isOutOfScopeEnabled = false;
    await el.updateComplete;
  });
  // The month header is the group label, and with the marking off every day renders in scope.
  await expect(page.locator("#probe .title")).toHaveCount(0);
  await expect(page.locator('#probe .day[data-outside="true"]')).toHaveCount(0);
  await expect(page.locator('#probe .day[data-outside="false"]')).toHaveCount(42);
});

test("the Gallery's CalendarView options drive the calendar", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=CalendarView");
  const calendar = page.locator(".sample-frame winui-calendar-view").first();
  // Both checkboxes start checked, so the page binds the switches on.
  await expect(calendar).toHaveAttribute("is-group-label-visible", "");
  await expect(calendar).toHaveAttribute("is-out-of-scope-enabled", "");
  await expect(calendar.locator(".title")).toBeVisible();
  await expect(calendar.locator('.day[data-outside="true"]')).not.toHaveCount(0);

  const example = page
    .locator(".x-example")
    .filter({ has: page.locator("winui-calendar-view") })
    .first();
  await example.locator("winui-checkbox", { hasText: "IsGroupLabelVisible" }).click();
  await expect(calendar.locator(".title")).toHaveCount(0);
  await example.locator("winui-checkbox", { hasText: "IsOutOfScopeEnabled" }).click();
  await expect(calendar.locator('.day[data-outside="true"]')).toHaveCount(0);

  // SelectionMode_SelectionChanged sets the calendar's mode from the combo.
  await example.locator('[data-x-name="selectionMode"]').evaluate((combo: any) => {
    combo.selectedIndex = 2;
    combo.dispatchEvent(new Event("selection-change", { bubbles: true }));
  });
  await expect(calendar).toHaveAttribute("selection-mode", "multiple");
});

test("the Gallery's CalendarView identifier and language combos drive the calendar", async ({
  page,
}) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=CalendarView");
  const calendar = page.locator(".sample-frame winui-calendar-view").first();
  // CalendarViewPage.xaml.cs fills the identifier combo from the CalendarIdentifiers and
  // selects Gregorian; the Language combo carries LanguageList's Name/Code pairs and its
  // first selection (English) reaches the calendar the way the handler does.
  const identifierCombo = page.locator('[data-x-name="calendarIdentifier"]');
  await expect(identifierCombo.locator("winui-combo-box-item")).toHaveCount(10);
  await expect(calendar).toHaveAttribute("calendar-identifier", "Gregorian");
  const languageCombo = page.locator('[data-x-name="calendarLanguages"]');
  await expect(languageCombo.locator("winui-combo-box-item")).toHaveCount(86);
  await expect(languageCombo.locator("winui-combo-box-item").first()).toHaveText("English");
  await expect(calendar).toHaveAttribute("language", "en");

  // The dump's OneWay binding carries a later identifier selection onto the calendar.
  await identifierCombo.getByRole("combobox").click();
  await page.getByRole("option", { name: "Hebrew", exact: true }).click();
  await expect(calendar).toHaveAttribute("calendar-identifier", "Hebrew");

  // The Language handler binds the selected code.
  await languageCombo.getByRole("combobox").click();
  await page.getByRole("option", { name: "Arabic", exact: true }).click();
  await expect(calendar).toHaveAttribute("language", "ar");
});
