import { test, expect } from "@playwright/test";

test("the AnnotatedScrollBar page tiles its repeater with the page's colors", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=AnnotatedScrollBar");
  const repeater = page.locator('[data-x-name="itemsRepeater"]');
  // PopulateColorCollection tiles the repeater: 32 Azure, 50 Crimson, 8 Cyan, 70 Fuchsia,
  // 90 Gold -- 250 brushes in all (AnnotatedScrollBarPage.xaml.cs:69-107).
  await expect.poll(() => repeater.evaluate((el: any) => (el.items as string[]).length)).toBe(250);
  const colors = () =>
    repeater.evaluate((el: any) =>
      [...el.renderRoot.querySelectorAll(".repeater-item")]
        .slice(0, 3)
        .map((item: any) => getComputedStyle(item.firstElementChild).backgroundColor),
    );
  // Azure #F0FFFF leads (KnownColors.h:12) and the tiles carry the template's 112x82 size.
  await expect
    .poll(colors)
    .toEqual(["rgb(240, 255, 255)", "rgb(240, 255, 255)", "rgb(240, 255, 255)"]);
  await expect
    .poll(() =>
      repeater.evaluate((el: any) => {
        const tile = el.renderRoot.querySelector(".repeater-item div");
        return tile ? getComputedStyle(tile).width + "x" + getComputedStyle(tile).height : null;
      }),
    )
    .toBe("112pxx82px");

  // Scrolling deep moves the realized window past the 32 Azure tiles, and each tile still
  // wears the color its index maps to -- the view is only 234px wide here, so one tile per
  // row, and the row count depends on the layout; the index-color mapping does not.
  await repeater.evaluate((el: any) => {
    el.viewport.scrollTop = 12000;
    el.viewport.dispatchEvent(new Event("scroll"));
  });
  const pastAzure = () =>
    repeater.evaluate((el: any) => {
      const first = el.renderRoot.querySelector(".repeater-item");
      if (!first) return false;
      const index = Number(first.getAttribute("data-index"));
      const expected =
        index < 32
          ? "rgb(240, 255, 255)" // Azure, KnownColors.h:12
          : index < 82
            ? "rgb(220, 20, 60)" // Crimson, KnownColors.h:27
            : index < 90
              ? "rgb(0, 255, 255)" // Cyan, KnownColors.h:28
              : index < 160
                ? "rgb(255, 0, 255)" // Fuchsia, KnownColors.h:53
                : "rgb(255, 215, 0)"; // Gold, KnownColors.h:56
      return index >= 32 && getComputedStyle(first.firstElementChild).backgroundColor === expected;
    });
  await expect.poll(pastAzure).toBe(true);
});
