import { test, expect, type Page } from "@playwright/test";

async function open(page: Page, name: string) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto(`/index.html?w=1200&h=800&theme=light&page=${name}`);
  await page.waitForSelector(".sample-frame");
}

test("both sides open on their own drag and invoke their own item", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const swipe = document.createElement("winui-swipe-control") as any;
    swipe.id = "probe";
    swipe.style.width = "500px";
    swipe.style.height = "68px";
    const content = document.createElement("span");
    content.textContent = "content";
    swipe.append(content);
    const left = document.createElement("winui-button");
    left.textContent = "Left action";
    const right = document.createElement("winui-button");
    right.textContent = "Right action";
    swipe.leftItems = [left];
    swipe.rightItems = [right];
    swipe.invocations = [];
    swipe.addEventListener("swipe-item-invoked", (event: any) =>
      swipe.invocations.push(event.detail.side),
    );
    document.body.append(swipe);
    await swipe.updateComplete;
  });
  const box = (await page.locator("#probe .content").boundingBox())!;
  // Drag right: the left panel shows, the right stays hidden.
  await page.mouse.move(box.x + 250, box.y + 30);
  await page.mouse.down();
  await page.mouse.move(box.x + 330, box.y + 30);
  await page.mouse.up();
  await expect(page.locator("#probe .actions.left")).toBeVisible();
  await expect(page.locator("#probe .actions.right")).toBeHidden();
  await page.locator("#probe .actions.left winui-button").click();
  await expect(page.locator("#probe .actions.left")).toBeHidden();
  // Drag left from rest: the right panel shows instead.
  await page.mouse.move(box.x + 250, box.y + 30);
  await page.mouse.down();
  await page.mouse.move(box.x + 170, box.y + 30);
  await page.mouse.up();
  await expect(page.locator("#probe .actions.right")).toBeVisible();
  await page.locator("#probe .actions.right winui-button").click();
  await expect(page.locator("#probe .actions.right")).toBeHidden();
  expect(await page.locator("#probe").evaluate((el: any) => el.invocations)).toEqual([
    "left",
    "right",
  ]);
});

test("a reveal panel pins past half and springs back below it", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const swipe = document.createElement("winui-swipe-control") as any;
    swipe.id = "probe";
    swipe.style.width = "500px";
    swipe.style.height = "68px";
    swipe.append(document.createElement("span"));
    swipe.leftItems = [document.createElement("winui-button")];
    document.body.append(swipe);
    await swipe.updateComplete;
  });
  const box = (await page.locator("#probe .content").boundingBox())!;
  const drag = async (dx: number) => {
    await page.mouse.move(box.x + 250, box.y + 30);
    await page.mouse.down();
    await page.mouse.move(box.x + 250 + dx, box.y + 30, { steps: 4 });
    await page.mouse.up();
  };
  await drag(30); // below half of the 72px action width
  expect(await page.locator("#probe").evaluate((el: any) => el.offset)).toBe(0);
  await drag(60); // past half
  expect(await page.locator("#probe").evaluate((el: any) => el.offset)).toBe(72);
});

test("execute paints the threshold pair and invokes on release past it", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const swipe = document.createElement("winui-swipe-control") as any;
    swipe.id = "probe";
    swipe.style.width = "500px";
    swipe.style.height = "68px";
    swipe.append(document.createElement("span"));
    const item = document.createElement("winui-swipe-item");
    item.setAttribute("text", "Archive");
    swipe.rightItems = [item];
    swipe.rightMode = "execute";
    swipe.invocations = 0;
    swipe.addEventListener("swipe-item-invoked", () => swipe.invocations++);
    document.body.append(swipe);
    await swipe.updateComplete;
  });
  const box = (await page.locator("#probe .content").boundingBox())!;
  /* The threshold is min(width - 1, c_ThresholdValue 100) = 100 for a 500px control. The
     serialized alpha differs per engine (0.302 vs 0.3), so the fills match by channel. */
  const background = () =>
    page.locator("#probe winui-swipe-item").evaluate((el) => getComputedStyle(el).backgroundColor);
  // Below the threshold: the pre-threshold fill, and no invocation on release.
  await page.mouse.move(box.x + 250, box.y + 30);
  await page.mouse.down();
  await page.mouse.move(box.x + 190, box.y + 30, { steps: 4 });
  expect(await background()).toMatch(/249, 249, 249, 0\.3/);
  await page.mouse.up();
  expect(await page.locator("#probe").evaluate((el: any) => el.invocations)).toBe(0);
  // Past the threshold: the accent fill; the release invokes and closes the row.
  await page.mouse.move(box.x + 250, box.y + 30);
  await page.mouse.down();
  await page.mouse.move(box.x + 100, box.y + 30, { steps: 6 });
  expect(await background()).toMatch(/0, 103, 192/);
  await page.mouse.up();
  expect(await page.locator("#probe").evaluate((el: any) => el.invocations)).toBe(1);
  expect(await page.locator("#probe").evaluate((el: any) => el.offset)).toBe(0);
});

test("an explicit item background survives the threshold, and remain-open stays", async ({
  page,
}) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const swipe = document.createElement("winui-swipe-control") as any;
    swipe.id = "probe";
    swipe.style.width = "500px";
    swipe.style.height = "68px";
    swipe.append(document.createElement("span"));
    const item = document.createElement("winui-swipe-item");
    item.setAttribute("text", "Lock");
    item.background = "red";
    item.behaviorOnInvoked = "remain-open";
    swipe.rightItems = [item];
    swipe.rightMode = "execute";
    document.body.append(swipe);
    await swipe.updateComplete;
  });
  const box = (await page.locator("#probe .content").boundingBox())!;
  await page.mouse.move(box.x + 250, box.y + 30);
  await page.mouse.down();
  await page.mouse.move(box.x + 100, box.y + 30, { steps: 6 });
  expect(
    await page
      .locator("#probe winui-swipe-item")
      .evaluate((el) => getComputedStyle(el).backgroundColor),
  ).toMatch(/255, 0, 0/);
  await page.mouse.up();
  // The item keeps its explicit red past the threshold and the row stays open.
  expect(await page.locator("#probe").evaluate((el: any) => el.offset)).not.toBe(0);
});

test("an empty side does not start a drag", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const swipe = document.createElement("winui-swipe-control") as any;
    swipe.id = "probe";
    document.body.append(swipe);
    await swipe.updateComplete;
  });
  const content = await page.locator("#probe .content").boundingBox();
  await page.mouse.move(content!.x + 100, content!.y + 20);
  await page.mouse.down();
  await page.mouse.move(content!.x + 20, content!.y + 20);
  await page.mouse.up();
  expect(await page.locator("#probe").evaluate((el: any) => el.offset)).toBe(0);
});

test("the page wires its five examples", async ({ page }) => {
  await open(page, "SwipeControl");
  // Examples 1 and 5 reveal from the left, 2 and 4 execute from the right.
  const example1 = page.locator('[data-x-name="Example1"] winui-swipe-control');
  const example2 = page.locator('[data-x-name="Example2"] winui-swipe-control');
  const example4 = page.locator('[data-x-name="Example4"] winui-swipe-control');
  const example5 = page.locator('[data-x-name="Example5"] winui-swipe-control');
  await expect(example1.locator("winui-swipe-item")).toHaveCount(2, { timeout: 10_000 });
  await expect(example2).toHaveAttribute("right-mode", "execute");
  await expect(example2.locator("winui-swipe-item")).toHaveCount(1);
  await expect(example4).toHaveAttribute("right-mode", "execute");
  await expect(example4.locator("winui-swipe-item")).toHaveCount(1);
  /* The panels stay hidden at rest, so the Coffee bitmap is asserted by its source, not by
     visibility. */
  await expect(example5.locator("winui-swipe-item img")).toHaveCount(1);
  await expect(example5.locator("winui-swipe-item img")).toHaveAttribute(
    "src",
    /Assets\/SampleMedia\/CoffeeCup\.png/,
  );
  // Example3's template wraps each list row in a SwipeControl with three actions.
  const rows = page.locator('[data-x-name="Example3"] winui-list-view-item');
  await expect(rows).toHaveCount(4);
  await expect(rows.first().locator("winui-swipe-item")).toHaveCount(3);
});

test("Accept toggles the content text and the list's Delete removes its row", async ({ page }) => {
  await open(page, "SwipeControl");
  const first = page.locator('[data-x-name="Example1"] winui-swipe-control');
  /* The items arrive with the icon-set fetches; the panel hides them at rest, so the drag
     comes first and the visibility check with it. */
  await expect(first.locator("winui-swipe-item")).toHaveCount(2, { timeout: 10_000 });
  const box = (await first.locator(".content").boundingBox())!;
  await page.mouse.move(box.x + 250, box.y + 30);
  await page.mouse.down();
  await page.mouse.move(box.x + 330, box.y + 30, { steps: 4 });
  await page.mouse.up();
  await expect(first.locator("winui-swipe-item").first()).toBeVisible();
  await first.locator("winui-swipe-item").filter({ hasText: "Accept" }).click();
  await expect(first.locator("winui-text-block")).toHaveText("Swipe Right - Accepted");
  await expect(first.locator("winui-swipe-item").first()).toHaveText("Cancel");

  // The list's Delete executes and takes its row with it (SwipeControlPage.xaml.cs:41-43).
  // The row's content is 200px wide, so the drag stays inside it: the threshold is
  // min(width - 1, 100) = 100 and the gesture covers 120.
  const row = page.locator('[data-x-name="Example3"] winui-list-view-item').first();
  const rowBox = (await row.locator(".content").boundingBox())!;
  await page.mouse.move(rowBox.x + 150, rowBox.y + rowBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(rowBox.x + 30, rowBox.y + rowBox.height / 2, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator('[data-x-name="Example3"] winui-list-view-item')).toHaveCount(3);
});
