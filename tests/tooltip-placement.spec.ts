import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, props: Record<string, string>) {
  await page.goto("/tests/fixture.html");
  await page.evaluate((props) => {
    const host = document.createElement("winui-tooltip") as any;
    host.id = "probe";
    for (const [name, value] of Object.entries(props)) host.setAttribute(name, value);
    host.textContent = "Target";
    Object.assign(host.style, {
      position: "absolute",
      left: "200px",
      top: "200px",
      width: "100px",
      height: "40px",
    });
    document.body.append(host);
  }, props);
  await page.locator("#probe").hover();
  await expect(page.locator("#probe .tip")).toBeVisible();
  await page
    .locator("#probe .tip")
    .evaluate((el) =>
      Promise.all(el.getAnimations().map((animation) => animation.finished.catch(() => {}))),
    );
}

test("VerticalOffset moves the default bottom placement", async ({ page }) => {
  await mount(page, { text: "Offset", "vertical-offset": "-80" });
  const rect = await page.locator("#probe .tip").boundingBox();
  // Bottom is 244 before the -80 offset.
  expect(rect!.y).toBe(164);
});

test("PlacementRect anchors Right placement to its 400px width", async ({ page }) => {
  await mount(page, {
    text: "Non-occluding information.",
    placement: "Right",
    "placement-rect": "0,0,400,266",
    "full-description": "Non-occluding tooltip",
  });
  const rect = await page.locator("#probe .tip").boundingBox();
  expect(rect!.x).toBe(604);
  expect(rect!.y).toBe(200);
  await expect(page.locator("#probe .tip")).toHaveAttribute(
    "aria-description",
    "Non-occluding tooltip",
  );
});

test("Top and Left placements use their respective edges", async ({ page }) => {
  await mount(page, { text: "Top", placement: "Top" });
  let rect = await page.locator("#probe .tip").boundingBox();
  expect(rect!.y + rect!.height).toBeLessThan(200);

  await mount(page, { text: "Left", placement: "Left" });
  rect = await page.locator("#probe .tip").boundingBox();
  expect(rect!.x + rect!.width).toBeLessThan(200);
});

test("a delayed tooltip is cancelled when the pointer leaves", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const host = document.createElement("winui-tooltip") as any;
    host.id = "probe";
    host.text = "Late";
    host.delay = 100;
    host.textContent = "Target";
    document.body.append(host);
    await host.updateComplete;
  });
  await page.locator("#probe").hover();
  await page.mouse.move(500, 400);
  await page.waitForTimeout(150);
  await expect(page.locator("#probe .tip")).toBeHidden();
});
