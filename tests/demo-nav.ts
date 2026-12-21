import type { Page } from "@playwright/test";

/**
 * Headless WebKit on macOS routes media audio to the system speakers -- Chromium launches
 * muted, WebKit has no mute flag. Any spec that walks the pages can land on the AutoPlay
 * media player and play out loud. The media player renders its <video> inside its shadow
 * root, which a document-level observer never sees, so attachShadow is patched: every
 * shadow root is observed the moment it exists and each added video drops to volume zero
 * before playback can start. A test that asserts on volume sets it afterwards, so nothing
 * else changes.
 */
export async function silenceMedia(page: Page) {
  await page.addInitScript(() => {
    /* The config's browser-level muting is the first line; this is the second: every
       media element -- <audio> included, and any arriving later inside a nested shadow
       root -- is silenced on arrival. */
    const silence = (media: HTMLMediaElement) => {
      media.volume = 0;
      media.muted = true;
    };
    /* The third line, and the airtight one: whatever element, shadow root or timing
       produces a playback, play() mutes it before a single sample can leave. */
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      silence(this);
      return play.apply(this, arguments as unknown as []);
    };
    const scan = (root: Node) => {
      if (root instanceof HTMLMediaElement) silence(root);
      root.querySelectorAll("video, audio").forEach((media) => silence(media as HTMLMediaElement));
    };
    const observe = (root: Node) => {
      new MutationObserver((records) => {
        for (const record of records) {
          for (const node of record.addedNodes) {
            if (node instanceof HTMLElement) {
              scan(node);
              /* A video can also arrive inside a nested shadow root. */
              if (node.shadowRoot) observe(node.shadowRoot);
            }
          }
        }
      }).observe(root, { childList: true, subtree: true });
    };
    const attachShadow = Element.prototype.attachShadow;
    Element.prototype.attachShadow = function (this: Element, init: ShadowRootInit) {
      const root = attachShadow.call(this, init);
      observe(root);
      return root;
    };
    const start = () => {
      scan(document);
      observe(document);
    };
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", start);
    } else {
      start();
    }
  });
}

/**
 * Open the demo on the All page. Navigation changes are animated, so every step waits for
 * the page that should be on screen instead of a fixed delay; CI machines are slower and the
 * leaving page stays hidden mid-transition.
 */
export async function startAll(page: Page) {
  /* Every item page becomes reachable from here, media player included -- silence first. */
  await silenceMedia(page);
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light");
  await page.waitForFunction(() => customElements.get("winui-tile") !== undefined);
  await page.waitForSelector("winui-navigation-item");
  await page.evaluate(() => {
    const item = [...document.querySelectorAll("winui-navigation-item")].find(
      (node) => (node as HTMLElement & { value: string }).value === "all",
    ) as HTMLElement & { shadowRoot: ShadowRoot };
    item.shadowRoot.querySelector<HTMLButtonElement>("button")!.click();
  });
  await page.locator(".list .sample").first().waitFor({ state: "visible", timeout: 15_000 });
}

/** Open the nth card and wait for its item page to replace the All list. */
export async function openCard(page: Page, index: number) {
  const card = page.locator(".list .sample").nth(index);
  await card.waitFor({ state: "visible", timeout: 20_000 });
  // The page entrance still moves the list, so a mouse click can land on a stale point and
  // leave the All page current; dispatch the card's own click instead.
  await card.evaluate((element) => (element as HTMLElement).click());
  await page.waitForFunction(
    () => {
      const view = document.querySelector(".page-view:not([hidden])");
      return view !== null && view.querySelector(".sample-frame") !== null;
    },
    undefined,
    { timeout: 20_000 },
  );
}

/** Use the title bar's back button and wait for the All list to be on screen again. */
export async function goBack(page: Page) {
  await page.evaluate(() => {
    const bar = document.querySelector("winui-title-bar") as HTMLElement & {
      shadowRoot: ShadowRoot;
    };
    bar.shadowRoot.querySelector<HTMLElement>(".back")!.click();
  });
  await page.locator(".list .sample").first().waitFor({ state: "visible", timeout: 20_000 });
}
