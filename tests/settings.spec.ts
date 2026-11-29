import { test, expect } from "@playwright/test";

test("settings rows share one header baseline with their Gallery icons", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=settings");
  await page.waitForSelector(".page-view:not([hidden]) winui-settings-card");
  await page.waitForTimeout(400);
  const rows = await page.evaluate(() =>
    [...document.querySelectorAll(".page-view:not([hidden]) winui-settings-card")]
      .filter((card) => card.parentElement?.closest("winui-settings-card") == null)
      .map((card) => {
        const root = (card as HTMLElement).shadowRoot!;
        const box = root.querySelector(".card")!.getBoundingClientRect();
        const text = root.querySelector(".text strong")!.getBoundingClientRect();
        const glyph = root.querySelector(".icon svg");
        return {
          heading: root.querySelector(".text strong")!.textContent ?? "",
          offset: Math.round(text.left - box.left),
          icon: glyph ? Math.round(glyph.getBoundingClientRect().width) : 0,
        };
      }),
  );
  const named = rows.filter((row) =>
    ["App theme", "Navigation style", "Sound", "Manage samples"].includes(row.heading),
  );
  expect(named).toHaveLength(4);
  // Every row carries its SettingsPage HeaderIcon (E790, F594, EC4F, E8A9), so the labels line up.
  expect(named.map((row) => row.icon)).toEqual([16, 16, 16, 16]);
  const offsets = named.map((row) => row.offset);
  expect(new Set(offsets).size).toBe(1);
});
