import { test, expect, type Page } from "@playwright/test";

/* The builder resolves RelativePanel attachments: Below/Above stack bands, RightOf/LeftOf
   order a band's children through a stable topological sort, and the RichEditBox panel's
   resolved list carries its ResourceDictionary instead of the children, so the declared
   Children win. */

async function open(page: Page, name: string) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto(`/index.html?w=1200&h=800&theme=light&page=${name}`);
  await page.waitForSelector(".sample-frame");
}

test("the RichEditBox toolbar sits adjacent on one row above its editor", async ({ page }) => {
  await open(page, "RichEditBox");
  const box = await page.evaluate(() => {
    const panel = document.querySelector(".sample-frame .x-relative-panel");
    const bands = [...(panel?.children ?? [])];
    const toolbar = bands[0] ? [...bands[0].children] : [];
    const editor = bands[1]?.querySelector("winui-rich-edit-box");
    const boxes = toolbar.map((child) => child.getBoundingClientRect());
    return {
      bands: bands.length,
      toolbarWidths: boxes.map((b) => Math.round(b.width)),
      toolbarGaps: boxes.slice(1).map((b, i) => Math.round(b.x - boxes[i].right)),
      oneRow: new Set(boxes.map((b) => Math.round(b.y))).size === 1,
      editorBelow:
        editor && boxes.length
          ? editor.getBoundingClientRect().y >= Math.max(...boxes.map((b) => b.bottom)) - 1
          : false,
    };
  });
  expect(box.bands).toBeGreaterThanOrEqual(2);
  expect(box.oneRow).toBe(true);
  /* The buttons touch: a grid would couple the editor's 300px column into the row. */
  expect(box.toolbarGaps.every((gap) => Math.abs(gap) <= 1)).toBe(true);
  expect(box.editorBelow).toBe(true);
});

test("the AutoSuggestBox details panel puts the title beside the image", async ({ page }) => {
  await open(page, "AutoSuggestBox");
  await page.locator('[data-x-name="Control2"] input').fill("date");
  await page.locator('[data-x-name="Control2"] .option').first().click();
  /* The image sets the title's offset; an unloaded one measures zero width and the row
     collapses onto the panel's edge. */
  await expect
    .poll(async () =>
      page
        .locator('[data-x-name="ControlImage"]')
        .evaluate((el) => el.getBoundingClientRect().width),
    )
    .toBeGreaterThan(0);
  const positions = await page.evaluate(() => {
    const rect = (name: string) =>
      document.querySelector(`[data-x-name="${name}"]`)?.getBoundingClientRect() ?? null;
    const image = rect("ControlImage");
    const title = rect("ControlTitle");
    const subtitle = rect("ControlSubtitle");
    return { image, title, subtitle };
  });
  expect(positions.title).not.toBeNull();
  expect(positions.image).not.toBeNull();
  /* RightOf puts the title beside the image; Below + the band edge put the subtitle under. */
  expect(positions.title!.x).toBeGreaterThanOrEqual(positions.image!.x + 40);
  expect(positions.title!.y).toBeCloseTo(positions.image!.y, 0);
  expect(positions.subtitle!.y).toBeGreaterThan(positions.title!.y);
});
