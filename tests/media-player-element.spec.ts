import { test, expect, type Page } from "@playwright/test";
import { fileURLToPath } from "node:url";

const ladybug = "/Assets/SampleMedia/ladybug.webm";
const fishes = fileURLToPath(
  new URL("../demo/public/Assets/SampleMedia/fishes.webm", import.meta.url),
);

/**
 * Headless WebKit on macOS routes media audio to the system speakers -- Chromium launches
 * muted, WebKit has no mute flag. The page's AutoPlay player would otherwise play out loud
 * during the run. Volume goes to zero at load and on every added video; the tests' own volume
 * assertions set it afterwards, so nothing else changes.
 */
async function silenceMedia(page: Page) {
  await page.addInitScript(() => {
    const silence = (video: HTMLVideoElement) => {
      video.volume = 0;
    };
    const scan = (root: ParentNode) => {
      if (root instanceof HTMLVideoElement) silence(root);
      root.querySelectorAll("video").forEach((video) => silence(video as HTMLVideoElement));
    };
    const observe = () => {
      if (!document.documentElement) return;
      new MutationObserver((records) => {
        for (const record of records) {
          for (const node of record.addedNodes) {
            if (node instanceof HTMLElement) scan(node);
          }
        }
      }).observe(document.documentElement, { childList: true, subtree: true });
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => {
        scan(document);
        observe();
      });
    } else {
      scan(document);
      observe();
    }
  });
}

async function expectDuration(player: import("@playwright/test").Locator, source: number) {
  /* Opus priming adds 47-54ms to the WebM container, not to the Gallery's video stream. */
  await expect
    .poll(async () => Math.abs((await videoState(player)).duration - source))
    .toBeLessThan(0.07);
}

async function videoState(player: import("@playwright/test").Locator) {
  return player.locator("video").evaluate((video: HTMLVideoElement) => ({
    duration: video.duration,
    currentTime: video.currentTime,
    paused: video.paused,
    volume: video.volume,
    muted: video.muted,
    autoplay: video.autoplay,
  }));
}

test("MediaPlayerElement uses the native defaults and template metrics", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const player = document.createElement("winui-media-player-element") as any;
    player.id = "probe";
    player.areTransportControlsEnabled = true;
    player.src = "/Assets/SampleMedia/ladybug.webm";
    document.body.append(player);
    await player.updateComplete;
  });
  const player = page.locator("#probe");
  expect(await player.evaluate((el: any) => el.autoPlay)).toBe(false);
  expect((await videoState(player)).autoplay).toBe(false);
  await expect(player.locator(".command.play")).toHaveCSS("width", "40px");
  await expect(player.locator(".command.play")).toHaveCSS("height", "40px");
  await expect(player.locator(".seek")).toHaveCSS("height", "32px");
  await expect(player.locator(".transport")).toHaveCSS("bottom", "12px");
  await expectDuration(player, 12.144);
});

test("the Gallery plays, seeks, changes volume and zooms the converted source", async ({
  page,
}) => {
  await silenceMedia(page);
  await page.goto("/index.html?w=1200&h=800&theme=light&page=MediaPlayerElement");
  const player = page.locator('[data-x-name="Player1"]');
  await expect(player).toHaveAttribute("src", /\/Assets\/SampleMedia\/ladybug\.webm$/);
  await expect(player).toHaveAttribute("are-transport-controls-enabled", "");
  await expect(player).not.toHaveAttribute("auto-play", "");
  await expect(page.locator('.sample-frame [data-type="MediaPlayerElement"]')).toHaveCount(0);
  await expectDuration(player, 12.144);
  expect((await videoState(player)).paused).toBe(true);

  await player.locator(".play").click();
  await expect.poll(async () => (await videoState(player)).currentTime).toBeGreaterThan(0.05);
  expect((await videoState(player)).paused).toBe(false);
  await player.locator(".play").click();
  expect((await videoState(player)).paused).toBe(true);
  await player.locator(".seek").evaluate((input: HTMLInputElement) => {
    input.value = "6";
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await expect(player.locator(".elapsed")).toHaveText("00:06");
  expect((await videoState(player)).currentTime).toBe(6);

  await player.locator(".mute").click();
  await expect(player.locator(".volume-panel")).toBeVisible();
  await player.locator(".volume").evaluate((input: HTMLInputElement) => {
    input.value = "37";
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  expect((await videoState(player)).volume).toBeCloseTo(0.37, 2);
  await player.locator(".audio-mute").click();
  expect((await videoState(player)).muted).toBe(true);
  await expect(player.locator(".volume-value")).toHaveText("0");
  await player.locator(".audio-mute").click();
  expect((await videoState(player)).muted).toBe(false);

  await player.locator(".zoom").click();
  await expect(player).toHaveAttribute("stretch", "UniformToFill");
  await expect(player.locator("video")).toHaveCSS("object-fit", "cover");
  await expect(player.locator(".zoom")).toHaveAttribute("aria-pressed", "true");
});

test("AutoPlay reaches Player2 and Open a file replaces Player1 with a Blob source", async ({
  page,
}) => {
  await silenceMedia(page);
  await page.goto("/index.html?w=1200&h=800&theme=light&page=MediaPlayerElement");
  const automatic = page.locator('[data-x-name="Player2"]');
  await expect(automatic).toHaveAttribute("src", /\/Assets\/SampleMedia\/fishes\.webm$/);
  await expect(automatic).toHaveAttribute("auto-play", "");
  await expect(automatic.locator(".transport")).toHaveCount(0);
  expect((await videoState(automatic)).autoplay).toBe(true);
  await expectDuration(automatic, 12.48);

  const chooser = page.waitForEvent("filechooser");
  await page.locator('[data-x-name="OpenFileButton"]').click();
  await (await chooser).setFiles(fishes);
  const player = page.locator('[data-x-name="Player1"]');
  expect(await player.evaluate((el: any) => el.src)).toMatch(/^blob:/);
  await expectDuration(player, 12.48);
  expect((await videoState(player)).paused).toBe(true);
});
