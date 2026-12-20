import { test, expect } from "@playwright/test";

test("the notification pages' combos carry their code-behind lists", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=AppNotification");
  const sounds = page.locator('[data-x-name="AppNotificationSoundEventsCombo"]');
  await expect(sounds.locator("winui-combo-box-item")).toHaveCount(6);
  await expect(sounds).toContainText("Reminder");
  await expect
    .poll(() =>
      sounds.evaluate((combo: any) => ({
        selected: combo.selected,
        index: combo.selectedIndex,
      })),
    )
    .toEqual({ selected: "Default", index: 0 });

  await page.goto("/index.html?w=1200&h=800&theme=light&page=BadgeNotificationManager");
  const glyphs = page.locator('[data-x-name="BadgeNotificationGlyphsCombo"]');
  await expect(glyphs.locator("winui-combo-box-item")).toHaveCount(13);
  await expect
    .poll(() =>
      glyphs.evaluate((combo: any) => ({
        selected: combo.selected,
        index: combo.selectedIndex,
      })),
    )
    .toEqual({ selected: "Activity", index: 1 });
});
