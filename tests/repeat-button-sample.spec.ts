import { test, expect, type Page } from "@playwright/test";

/* RepeatButtonPage.xaml.cs:18-25 counts every Click into the output TextBlock; the
   dump keeps the trigger, the output and the disable checkbox's IsEnabled binding,
   and the binder now carries the count. */

async function open(page: Page) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=RepeatButton");
  await page.waitForSelector(".sample-frame");
}

test("the repeat button counts every click and repetition into the output", async ({ page }) => {
  await open(page);
  const output = page.locator('[data-x-name="Control1Output"]');
  await expect(output).toHaveAttribute("aria-live", "polite");
  const button = page.locator('[data-x-name="Control1"]');

  await button.click();
  await expect(output).toHaveText("Number of clicks: 1");

  /* RepeatButton_Partial.cpp's UpdateRepeatState: holding the button fires again,
     and each repetition is a Click the handler counts. The hold outlasts the first
     two repetitions (Delay 500 + Interval 33) several times over: a loaded runner
     can push the pointerdown handler hundreds of milliseconds past the wall clock,
     and a 700ms hold left only one repetition's worth of slack -- which is exactly
     how it failed on CI. */
  const box = (await button.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(1500);
  await page.mouse.up();
  await expect
    .poll(async () => Number((await output.textContent())?.match(/\d+/)?.[0]))
    .toBeGreaterThan(2);

  /* The dumped IsEnabled binding freezes the count while the checkbox disables it. */
  const before = await output.textContent();
  await page.locator('[data-x-name="DisableControl1"]').click();
  await expect(button).toHaveAttribute("disabled", "");
  await button.click({ force: true });
  await expect(output).toHaveText(before ?? "");
});
