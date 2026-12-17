import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, autoPlay: boolean | "default" = false) {
  await page.goto("/tests/fixture.html");
  await page.evaluate((autoPlay) => {
    const player = document.createElement("winui-animated-visual-player") as any;
    player.id = "probe";
    player.style.width = "225px";
    player.style.height = "400px";
    player.src = "/Assets/AnimatedVisuals/LottieLogo1.json";
    if (autoPlay !== "default") player.autoPlay = autoPlay;
    document.body.append(player);
  }, autoPlay);
  const player = page.locator("#probe");
  await expect(player).toHaveAttribute("is-animated-visual-loaded", "");
  await expect(player.locator("svg")).toBeVisible();
  return player;
}

test("loads the verified local Lottie and honours AutoPlay", async ({ page }) => {
  const player = await mount(page);
  await expect(player).toHaveAttribute("data-duration", "5967");
  await expect(player).toHaveAttribute("data-progress", "0.000000");
  await expect(player.locator("svg")).toHaveAttribute("preserveAspectRatio", "xMidYMid meet");
  expect(await player.locator("svg path").count()).toBeGreaterThan(20);
  await player.evaluate((el: any) => {
    el.playbackRate = 20;
    el.autoPlay = true;
  });
  await expect(player).toHaveAttribute("is-playing", "");
  await expect.poll(() => player.evaluate((el: any) => el.progress)).toBeGreaterThan(0);
  await player.evaluate((el: any) => el.setProgress(0));
  await expect(player).not.toHaveAttribute("is-playing", "");
});

test("AutoPlay defaults to true as the IDL declares", async ({ page }) => {
  const player = await mount(page, "default");
  await expect(player).toHaveAttribute("is-playing", "");
  await expect.poll(() => player.evaluate((el: any) => el.progress)).toBeGreaterThan(0);
  await player.evaluate((el: any) => el.setProgress(0));
  await expect(player).not.toHaveAttribute("is-playing", "");
});

test("Pause keeps the play alive and Resume continues the same progress", async ({ page }) => {
  const player = await mount(page);
  await player.evaluate((el: any) => {
    el.playbackRate = 4;
    void el.playAsync(0, 1, false);
  });
  await expect.poll(() => player.evaluate((el: any) => el.progress)).toBeGreaterThan(0.2);
  await player.evaluate((el: any) => el.pause());
  const frozen = await player.evaluate((el: any) => el.progress);
  await page.waitForTimeout(150);
  expect(await player.evaluate((el: any) => el.progress)).toBeCloseTo(frozen, 6);
  expect(await player.evaluate((el: any) => el.isPlaying)).toBe(true);
  await player.evaluate((el: any) => el.resume());
  await expect.poll(() => player.evaluate((el: any) => el.progress)).toBeGreaterThan(frozen + 0.03);
  await player.evaluate((el: any) => el.setProgress(0.5));
  await expect(player).toHaveAttribute("data-progress", "0.500000");
  expect(await player.evaluate((el: any) => el.isPlaying)).toBe(false);
});

test("Stop completes PlayAsync and restores the segment's fromProgress", async ({ page }) => {
  const player = await mount(page);
  await player.evaluate((el: any) => {
    el.playbackRate = 1;
    void el.playAsync(0.4, 0.8, false).then(() => el.setAttribute("data-completed", ""));
  });
  await expect.poll(() => player.evaluate((el: any) => el.progress)).toBeGreaterThan(0.5);
  await player.evaluate((el: any) => el.stop());
  await expect(player).toHaveAttribute("data-progress", "0.400000");
  await expect(player).toHaveAttribute("data-completed", "");
  expect(await player.evaluate((el: any) => el.isPlaying)).toBe(false);
});

test("the Gallery wires Play, Pause, Stop and Reverse to the same player", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=AnimatedVisualPlayer");
  const player = page.locator('[data-x-name="Player"]');
  const play = page.locator('[data-x-name="PlayButton"]');
  const pause = page.locator('[data-x-name="PauseButton"]');
  const stop = page.locator('[data-x-name="StopButton"]');
  const reverse = page.locator('[data-x-name="ReverseButton"]');
  await expect(player).toHaveAttribute("is-animated-visual-loaded", "");
  await expect(player).toHaveAttribute("data-duration", "5967");
  await expect(player).not.toHaveAttribute("is-playing", "");

  await play.click();
  await expect.poll(() => player.evaluate((el: any) => el.progress)).toBeGreaterThan(0.04);
  await pause.click();
  await expect(pause).toHaveAttribute("checked", "");
  const frozen = await player.evaluate((el: any) => el.progress);
  await page.waitForTimeout(100);
  expect(await player.evaluate((el: any) => el.progress)).toBeCloseTo(frozen, 6);
  expect(await player.evaluate((el: any) => el.isPlaying)).toBe(true);

  await play.click();
  await expect(pause).not.toHaveAttribute("checked", "");
  await expect.poll(() => player.evaluate((el: any) => el.progress)).toBeGreaterThan(frozen + 0.01);
  await stop.click();
  await expect(player).toHaveAttribute("data-progress", "0.000000");
  expect(await player.evaluate((el: any) => el.isPlaying)).toBe(false);

  await reverse.click();
  expect(await player.evaluate((el: any) => el.playbackRate)).toBe(-1);
  await expect.poll(() => player.evaluate((el: any) => el.progress)).toBeLessThan(0.99);
  expect(await player.evaluate((el: any) => el.isPlaying)).toBe(true);
  await stop.click();
  await expect(player).toHaveAttribute("data-progress", "0.000000");
  await expect(page.locator('.sample-frame [data-type="AnimatedVisualPlayer"]')).toHaveCount(0);
  await expect(page.locator('.sample-frame [data-type="LottieLogo1"]')).toHaveCount(0);
});
