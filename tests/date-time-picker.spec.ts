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
    await (document.querySelector("#probe") as any).updateComplete;
  });
}

test("DatePicker formats each real day and hides the year everywhere", async ({ page }) => {
  await mount(page, "winui-date-picker", {
    value: "2026-11-29",
    "day-format": "{day.integer} ({dayofweek.abbreviated})",
    "year-visible": "false",
  });
  await expect(page.locator("#probe .field")).toContainText("November 29 (Sun)");
  await expect(page.locator("#probe .field")).not.toContainText("2026");
  await page.locator("#probe .field").click();
  await expect(page.locator("#probe .flyout .column")).toHaveCount(2);
  const days = page.locator("#probe .flyout .column").nth(1).locator(".option");
  await expect(days).toHaveCount(30);
  await expect(days.nth(28)).toHaveText("29 (Sun)");
  await expect(days.nth(28)).toHaveAttribute("aria-selected", "true");
});

test("DatePicker clamps the day when a shorter month is chosen", async ({ page }) => {
  await mount(page, "winui-date-picker", { value: "2026-01-31" });
  await page.locator("#probe .field").click();
  await page.locator("#probe .flyout .column").first().locator(".option").nth(1).click();
  expect(await page.locator("#probe").evaluate((el: any) => el.value)).toBe("2026-02-28");
  await expect(page.locator("#probe .flyout .column").nth(1).locator(".option")).toHaveCount(28);
});

test("DatePicker includes the selected year in its source", async ({ page }) => {
  await mount(page, "winui-date-picker", { value: "2026-11-29" });
  await page.locator("#probe .field").click();
  const years = page.locator("#probe .flyout .column").nth(2).locator(".option");
  await expect(years).toHaveCount(201);
  await expect(years.nth(100)).toHaveText("2026");
  await expect(years.nth(100)).toHaveAttribute("aria-selected", "true");
});

test("TimePicker coerces to MinuteIncrement and lists only valid minutes", async ({ page }) => {
  await mount(page, "winui-time-picker", {
    value: "14:37",
    "clock-identifier": "24HourClock",
    "minute-increment": "15",
  });
  expect(await page.locator("#probe").evaluate((el: any) => el.value)).toBe("14:30");
  await expect(page.locator("#probe .field")).toContainText("14:30");
  await page.locator("#probe .field").click();
  const minutes = page.locator("#probe .flyout .column").nth(1).locator(".option");
  await expect(minutes).toHaveText(["00", "15", "30", "45"]);
  await minutes.nth(3).click();
  expect(await page.locator("#probe").evaluate((el: any) => el.value)).toBe("14:45");
});

test("TimePicker MinuteIncrement=0 means whole hours", async ({ page }) => {
  await mount(page, "winui-time-picker", {
    value: "14:37",
    "clock-identifier": "24HourClock",
    "minute-increment": "0",
  });
  expect(await page.locator("#probe").evaluate((el: any) => el.value)).toBe("14:00");
  await page.locator("#probe .field").click();
  await expect(page.locator("#probe .flyout .column").nth(1).locator(".option")).toHaveText(["00"]);
});

test("12HourClock has twelve hours and an independent day-period column", async ({ page }) => {
  await mount(page, "winui-time-picker", {
    value: "14:30",
    "clock-identifier": "12HourClock",
  });
  await expect(page.locator("#probe .field")).toContainText("2:30 PM");
  await page.locator("#probe .field").click();
  await expect(page.locator("#probe .flyout .column")).toHaveCount(3);
  await expect(page.locator("#probe .flyout .column").first().locator(".option")).toHaveCount(12);
  const periods = page.locator("#probe .period .option");
  await expect(periods).toHaveText(["AM", "PM"]);
  await expect(periods.nth(1)).toHaveAttribute("aria-selected", "true");
  await page.locator("#probe .flyout .column").first().locator(".option").nth(9).click();
  expect(await page.locator("#probe").evaluate((el: any) => el.value)).toBe("21:30");
  await periods.nth(0).click();
  expect(await page.locator("#probe").evaluate((el: any) => el.value)).toBe("09:30");
});

test("the Gallery maps the four picker properties", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=DatePicker");
  await expect(
    page.locator('.sample-frame winui-date-picker[year-visible="false"]').first(),
  ).toBeVisible();
  await page.goto("/index.html?w=1200&h=800&theme=light&page=TimePicker");
  await expect(
    page.locator('.sample-frame winui-time-picker[minute-increment="15"]').first(),
  ).toBeVisible();
  await expect(
    page.locator('.sample-frame winui-time-picker[clock-identifier="12HourClock"]').first(),
  ).toBeVisible();
});
