import { test, expect } from "@playwright/test";

test("the PipsPager page's FlipView carries the pictures and the pips follow", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=PipsPager");
  const gallery = page.locator('[data-x-name="Gallery"]');
  const pages = gallery.locator("winui-flip-view-item");
  // Pictures lists eight landscape images and the ItemTemplate shows each as an Image.
  await expect(pages).toHaveCount(8);
  await expect(gallery.locator("img").first()).toHaveAttribute("src", /LandscapeImage1\.jpg$/);

  const pips = page.locator('[data-x-name="FlipViewPipsPager"]');
  // NumberOfPages binds Pictures.Count; the pager shows a window of pips for the eight.
  await expect.poll(() => pips.evaluate((el: any) => el.numberOfPages)).toBe(8);
  const selectedPip = () =>
    pips.evaluate((el: any) =>
      [...el.renderRoot.querySelectorAll("button.pip")].findIndex(
        (pip: any) => pip.getAttribute("aria-current") === "true",
      ),
    );
  await expect.poll(selectedPip).toBe(0);

  // The FlipView's next button moves the page and the pips follow the TwoWay binding.
  await gallery.locator(".next").click();
  await expect.poll(selectedPip).toBe(1);
  await gallery.locator(".previous").click();
  await expect.poll(selectedPip).toBe(0);

  // A pip click moves the FlipView the other way: the window shows five of the eight pips,
  // so the fifth visible pip is page four.
  await pips.evaluate((el: any) => {
    el.renderRoot.querySelectorAll("button.pip")[4].click();
  });
  await expect.poll(() => gallery.evaluate((el: any) => el.selected)).toBe(4);
});
