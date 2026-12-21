import { test, expect, type Page } from "@playwright/test";

async function open(page: Page) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ImplicitTransition");
  await expect(page.locator(".sample-frame")).toBeVisible();
}

async function timing(target: ReturnType<Page["locator"]>) {
  return target.evaluate((el) =>
    el.getAnimations().map((animation) => ({
      duration: (animation.effect as KeyframeEffect).getTiming().duration,
      easing: (animation.effect as KeyframeEffect).getTiming().easing,
      frames: (animation.effect as KeyframeEffect).getKeyframes(),
    })),
  );
}

async function finish(target: ReturnType<Page["locator"]>) {
  await target.evaluate((el) => el.getAnimations().forEach((animation) => animation.finish()));
}

test("ContentPresenter toggles Blue and Yellow with the 150ms linear BrushTransition", async ({
  page,
}) => {
  await open(page);
  const presenter = page.locator(".sample-frame [data-brush]");
  await expect(presenter).toHaveCount(1);
  await expect(presenter).toHaveAttribute("data-brush", "blue");
  await expect(presenter).toHaveCSS("background-color", "rgb(0, 0, 255)");
  await expect(page.locator('.sample-frame [data-type="ContentPresenter"]')).toHaveCount(0);

  const button = page.locator(".sample-frame winui-button").filter({
    hasText: "Change Background Color",
  });
  await button.click();
  await expect(presenter).toHaveAttribute("data-brush", "yellow");
  /* The transition registers after the click's property write; under load a single
     read can land before it exists, so the poll waits for the timing. */
  await expect
    .poll(async () => (await timing(presenter)).map(({ frames, ...rest }) => rest))
    .toEqual([{ duration: 150, easing: "linear" }]);
  await finish(presenter);
  await expect(presenter).toHaveCSS("background-color", "rgb(255, 255, 0)");

  await button.click();
  await expect(presenter).toHaveAttribute("data-brush", "blue");
  await finish(presenter);
  await expect(presenter).toHaveCSS("background-color", "rgb(0, 0, 255)");
});

test("Opacity applies from NumberBox Enter and the button with ScalarTransition timing", async ({
  page,
}) => {
  await open(page);
  const rectangle = page.locator(".sample-frame .x-shape").nth(0);
  const number = page.locator('.sample-frame winui-number-box[header="Opacity (0.0 to 1.0)"]');
  await number.locator("input").fill("0.8");
  await number.locator("input").press("Enter");
  expect(await rectangle.evaluate((el) => el.style.opacity)).toBe("0.8");
  /* The transition registers after the click's property write; under load a single
     read can land before it exists, so the poll waits for the timing. */
  await expect
    .poll(async () => (await timing(rectangle)).map(({ frames, ...rest }) => rest))
    .toEqual([{ duration: 300, easing: "cubic-bezier(0.8, 0, 0.2, 1)" }]);
  await finish(rectangle);
  await expect(rectangle).toHaveCSS("opacity", "0.8");

  await number.locator("input").fill("0.2");
  await page.locator(".sample-frame winui-button").filter({ hasText: "Set Opacity" }).click();
  expect(await rectangle.evaluate((el) => el.style.opacity)).toBe("0.2");
  await finish(rectangle);
  await expect(rectangle).toHaveCSS("opacity", "0.2");
});

test("Rotation uses a centred scalar rotation", async ({ page }) => {
  await open(page);
  const rectangle = page.locator(".sample-frame .x-shape").nth(1);
  const number = page.locator('.sample-frame winui-number-box[header="Rotation (0.0 to 360.0)"]');
  await number.locator("input").fill("90");
  await page.locator(".sample-frame winui-button").filter({ hasText: "Set Rotation" }).click();
  expect(await rectangle.evaluate((el) => getComputedStyle(el).transformOrigin)).toMatch(
    /^25px 25px/,
  );
  expect(await rectangle.evaluate((el) => el.style.rotate)).toBe("90deg");
  /* The transition registers after the click's property write; under load a single
     read can land before it exists, so the poll waits for the timing. */
  await expect
    .poll(async () => (await timing(rectangle)).map(({ frames, ...rest }) => rest))
    .toEqual([{ duration: 300, easing: "cubic-bezier(0.8, 0, 0.2, 1)" }]);
  await finish(rectangle);
  expect(await rectangle.evaluate((el) => getComputedStyle(el).rotate)).toBe("90deg");
});

test("Scale presets and Vector3Transition components snap disabled axes", async ({ page }) => {
  await open(page);
  const rectangle = page.locator(".sample-frame .x-shape").nth(2);
  const number = page.locator('.sample-frame winui-number-box[header="Scale (0.0 to 5.0)"]');
  await page.locator('.sample-frame winui-button[tag="2.0"]').click();
  expect(await rectangle.evaluate((el) => getComputedStyle(el).transformOrigin)).toMatch(
    /^0px 0px/,
  );
  expect(await rectangle.evaluate((el) => el.style.scale)).toBe("2 2 2");
  /* The transition registers after the click's property write; under load a single
     read can land before it exists, so the poll waits for the timing. */
  await expect
    .poll(async () => (await timing(rectangle)).map(({ frames, ...rest }) => rest))
    .toEqual([{ duration: 300, easing: "cubic-bezier(0.8, 0, 0.2, 1)" }]);
  await finish(rectangle);

  const options = number.locator("..");
  await options.locator("winui-checkbox").filter({ hasText: "Animate X" }).click();
  await number.locator("input").fill("0.5");
  await options.locator("winui-button").filter({ hasText: "Set custom scale" }).click();
  await expect.poll(async () => (await timing(rectangle)).length).toBeGreaterThan(0);
  const frames = (await timing(rectangle))[0].frames;
  expect(frames[0].scale).toBe("0.5 2 2");
  expect(frames[1].scale).toBe("0.5 0.5 0.5");
  await finish(rectangle);

  for (const label of ["Animate Y", "Animate Z"]) {
    await options.locator("winui-checkbox").filter({ hasText: label }).click();
  }
  await number.locator("input").fill("1");
  await options.locator("winui-button").filter({ hasText: "Set custom scale" }).click();
  expect(await rectangle.evaluate((el) => el.style.scale)).toMatch(/^1(?: 1){0,2}$/);
  expect(await timing(rectangle)).toEqual([]);
});

test("Translation uses pixel vectors and honours disabled components", async ({ page }) => {
  await open(page);
  const rectangle = page.locator(".sample-frame .x-shape").nth(3);
  const number = page.locator(
    '.sample-frame winui-number-box[header="Translation (0.0 to 200.0)"]',
  );
  await page.locator('.sample-frame winui-button[tag="100"]').click();
  expect(await rectangle.evaluate((el) => el.style.translate)).toBe("100px 100px 100px");
  /* The transition registers after the click's property write; under load a single
     read can land before it exists, so the poll waits for the timing. */
  await expect
    .poll(async () => (await timing(rectangle)).map(({ frames, ...rest }) => rest))
    .toEqual([{ duration: 300, easing: "cubic-bezier(0.8, 0, 0.2, 1)" }]);
  await finish(rectangle);

  const options = number.locator("..");
  await options.locator("winui-checkbox").filter({ hasText: "Animate Y" }).click();
  await number.locator("input").fill("200");
  await options.locator("winui-button").filter({ hasText: "Set custom Translation" }).click();
  const frames = (await timing(rectangle))[0].frames;
  expect(frames[0].translate).toBe("100px 200px 100px");
  expect(frames[1].translate).toBe("200px 200px 200px");
  await finish(rectangle);
  expect(await rectangle.evaluate((el) => getComputedStyle(el).translate)).toBe(
    "200px 200px 200px",
  );
});
