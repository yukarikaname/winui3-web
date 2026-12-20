import { test, expect, type Locator } from "@playwright/test";

async function draw(target: Locator, from = { x: 50, y: 60 }, to = { x: 120, y: 100 }) {
  await expect(target).toBeVisible();
  await target.scrollIntoViewIfNeeded();
  const box = await target.boundingBox();
  if (!box) throw new Error("drawing target has no box");
  await target.page().mouse.move(box.x + from.x, box.y + from.y);
  await target.page().mouse.down();
  await target.page().mouse.move(box.x + to.x, box.y + to.y, { steps: 8 });
  await target.page().mouse.up();
}

async function choose(combo: Locator, name: string) {
  await combo.locator(".root").click();
  await expect(combo.locator(".root")).toHaveAttribute("aria-expanded", "true");
  await combo.getByRole("option", { name, exact: true }).click();
}

test("InkCanvas captures, filters, saves and restores real pointer strokes", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const canvas = document.createElement("winui-ink-canvas") as any;
    canvas.id = "probe";
    canvas.color = "red";
    canvas.strokeWidth = 4;
    Object.assign(canvas.style, { display: "block", width: "300px", height: "200px" });
    document.body.append(canvas);
    await canvas.updateComplete;
  });
  const canvas = page.locator("#probe");
  await draw(canvas);
  await expect(canvas.locator("path")).toHaveCount(1);
  await expect(canvas.locator("path")).toHaveAttribute("stroke", "red");
  await expect(canvas.locator("path")).toHaveAttribute("stroke-width", "4");
  await expect.poll(async () => canvas.evaluate((el: any) => el.getStrokes().length)).toBe(1);
  expect(await canvas.evaluate((el: any) => el.getStrokes()[0].points.length)).toBeGreaterThan(2);
  const saved = await canvas.evaluate((el: any) => el.save());
  await canvas.evaluate((el: any) => el.clear());
  await expect(canvas.locator("path")).toHaveCount(0);
  await canvas.evaluate((el: any, data) => el.loadStrokes(data), saved);
  await expect(canvas.locator("path")).toHaveCount(1);

  await canvas.evaluate((el: any) => {
    el.inputDeviceTypes = "Pen";
  });
  await draw(canvas, { x: 20, y: 20 }, { x: 30, y: 30 });
  await expect(canvas.locator("path")).toHaveCount(1);
  await canvas.evaluate((el: any) => {
    el.inputDeviceTypes = "Mouse Pen Touch";
    el.isInputEnabled = false;
  });
  await draw(canvas, { x: 20, y: 20 }, { x: 30, y: 30 });
  await expect(canvas.locator("path")).toHaveCount(1);
  await canvas.evaluate((el: any) => {
    el.isInputEnabled = true;
    el.tool = "Eraser";
  });
  await canvas.locator("svg").click({ position: { x: 75, y: 75 } });
  await expect(canvas.locator("path")).toHaveCount(0);
});

test("the Gallery saves, clears and restores ink with the source status text", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=InkCanvas");
  const drawing = page.locator('[data-x-name="drawingCanvas"]');
  await draw(drawing);
  await expect(drawing.locator("path")).toHaveAttribute("stroke-width", "4");
  await choose(page.locator('[data-x-name="inkColor"]'), "Red");
  await page.locator('[data-x-name="strokeWidth"]').evaluate((el: any) => {
    el.value = 6;
    el.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await draw(drawing, { x: 160, y: 160 }, { x: 200, y: 190 });
  await expect(drawing.locator("path").nth(1)).toHaveAttribute("stroke", "red");
  await expect(drawing.locator("path").nth(1)).toHaveAttribute("stroke-width", "6");
  await page.locator('[aria-label="Clear drawing"]').click();
  await expect(drawing.locator("path")).toHaveCount(0);

  const strokes = page.locator('[data-x-name="strokesCanvas"]');
  await draw(strokes);
  await expect(page.locator('[data-x-name="strokeCount"]')).toHaveText("1 stroke(s) on canvas");
  await page.locator('[aria-label="Save drawing"]').click();
  await expect(page.locator('[data-x-name="strokesStatus"]')).toHaveText(
    "Saved 1 stroke(s). Clear the canvas to restore them.",
  );
  await page.locator('[aria-label="Clear saved drawing canvas"]').click();
  await expect(strokes.locator("path")).toHaveCount(0);
  const restore = page.locator('[data-x-name="restoreButton"]');
  await expect(restore).toBeEnabled();
  await restore.click();
  await expect(strokes.locator("path")).toHaveCount(1);
  await expect(page.locator('[data-x-name="strokesStatus"]')).toHaveText("Restored 1 stroke(s).");
});

test("InkToolbar applies tool defaults, visibility, erasing and flyout placement", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=InkCanvas");
  /* The page entrance lifts its content into place over 400ms; drawing while it moves would
     record the strokes against a box that is about to shift, and the eraser's later click
     would miss them. Wait for the motion and the fonts to settle first. */
  await page.evaluate(() => document.fonts.ready);
  await page.waitForFunction(
    () => !document.getAnimations().some((animation) => animation.playState === "running"),
  );
  const toolbar = page.locator('[data-x-name="sampleToolbar"]');
  const canvas = page.locator('[data-x-name="toolbarCanvas"]');
  const ballpoint = page.locator('[data-x-name="ballpointButton"]');
  await expect(ballpoint).toHaveAttribute("selected", "");
  await expect(ballpoint.locator("button")).toHaveCSS("width", "36px");
  await expect(ballpoint.locator("button")).toHaveCSS("height", "36px");
  await draw(canvas);
  await expect(canvas.locator("path")).toHaveAttribute("stroke-width", "2");

  const active = page.locator('[data-x-name="activeTool"]');
  await choose(active, "Highlighter");
  const highlighter = page.locator('[data-x-name="highlighterButton"]');
  await expect(highlighter).toHaveAttribute("selected", "");
  await draw(canvas, { x: 160, y: 160 }, { x: 200, y: 190 });
  await expect(canvas.locator("path").nth(1)).toHaveAttribute("stroke", "yellow");
  await expect(canvas.locator("path").nth(1)).toHaveAttribute("stroke-width", "36");
  await expect(canvas.locator("path").nth(1)).toHaveAttribute("stroke-opacity", "0.5");

  await page.locator('[data-x-name="showHighlighter"]').click();
  await expect(highlighter).toBeHidden();
  await expect(ballpoint).toHaveAttribute("selected", "");
  await choose(active, "Eraser");
  await expect(page.locator('[data-x-name="showEraser"]')).toBeChecked();
  await expect(page.locator('[data-x-name="eraserButton"]')).toHaveAttribute("selected", "");
  // A loaded runner can swallow the first click's moment; re-aim until the stroke goes.
  await expect
    .poll(async () => {
      const count = await canvas.locator("path").count();
      if (count > 1) {
        await canvas.locator("svg").click({ position: { x: 75, y: 75 } });
      }
      return canvas.locator("path").count();
    })
    .toBe(1);
  await expect(canvas.locator("path")).toHaveAttribute("data-tool", "Highlighter");

  await choose(page.locator('[data-x-name="buttonFlyoutPlacement"]'), "Right");
  await expect(toolbar).toHaveAttribute("button-flyout-placement", "Right");
  for (const type of [
    "InkCanvas",
    "InkToolbar",
    "InkToolbarBallpointPenButton",
    "InkToolbarPencilButton",
    "InkToolbarHighlighterButton",
    "InkToolbarEraserButton",
  ]) {
    await expect(page.locator(`.sample-frame [data-type="${type}"]`)).toHaveCount(0);
  }
});
