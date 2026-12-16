import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page) {
  await page.goto("/tests/fixture.html");
  await page.evaluate(() => {
    const button = document.createElement("winui-repeat-button") as any;
    button.id = "probe";
    button.textContent = "Repeat";
    button.delay = 60;
    button.interval = 33;
    button.addEventListener("invoke", () => {
      const root = document.documentElement;
      root.dataset.invocations = String(Number(root.dataset.invocations ?? 0) + 1);
    });
    document.body.append(button);
  });
  await page.evaluate(async () => await (document.querySelector("#probe") as any).updateComplete);
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
}

const count = (page: Page) =>
  page.evaluate(() => Number(document.documentElement.dataset.invocations ?? 0));
const pointer = (page: Page, type: string, button = 0) =>
  page.locator("#probe").evaluate(
    (el, { type, button }) => {
      el.shadowRoot!.querySelector("button")!.dispatchEvent(
        new PointerEvent(type, { bubbles: true, button, isPrimary: true, pointerId: 1 }),
      );
    },
    { type, button },
  );

test("Delay and Interval use the source defaults and reject invalid values", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  const values = await page.evaluate(() => {
    const button = document.createElement("winui-repeat-button") as any;
    const invalid = (set: () => void) => {
      try {
        set();
        return false;
      } catch (error) {
        return error instanceof RangeError;
      }
    };
    return {
      delay: button.delay,
      interval: button.interval,
      negativeDelay: invalid(() => (button.delay = -1)),
      zeroInterval: invalid(() => (button.interval = 0)),
      delayAfter: button.delay,
      intervalAfter: button.interval,
    };
  });
  expect(values).toEqual({
    delay: 500,
    interval: 33,
    negativeDelay: true,
    zeroInterval: true,
    delayAfter: 500,
    intervalAfter: 33,
  });
});

test("the left pointer invokes on press, repeats, and stops on release", async ({ page }) => {
  await mount(page);
  await pointer(page, "pointerdown", 2);
  expect(await count(page)).toBe(0);
  await pointer(page, "pointerdown");
  expect(await count(page)).toBe(1);
  await page.clock.runFor(59);
  expect(await count(page)).toBe(1);
  await page.clock.runFor(1);
  expect(await count(page)).toBe(2);
  await page.clock.runFor(33);
  expect(await count(page)).toBe(3);
  await pointer(page, "pointerup");
  await page.clock.runFor(200);
  expect(await count(page)).toBe(3);
});

test("leaving pauses a held pointer and re-entering starts Delay again", async ({ page }) => {
  await mount(page);
  await pointer(page, "pointerdown");
  await page.clock.runFor(60);
  expect(await count(page)).toBe(2);
  await pointer(page, "pointerleave");
  await page.clock.runFor(100);
  expect(await count(page)).toBe(2);
  await pointer(page, "pointerenter");
  await page.clock.runFor(59);
  expect(await count(page)).toBe(2);
  await page.clock.runFor(1);
  expect(await count(page)).toBe(3);
  await pointer(page, "pointerup");
});

test("Space repeats but Enter invokes only once", async ({ page }) => {
  await mount(page);
  const button = page.locator("#probe").locator("button");
  await button.focus();
  await page.keyboard.down("Space");
  expect(await count(page)).toBe(1);
  await page.clock.runFor(60);
  expect(await count(page)).toBe(2);
  await page.clock.runFor(33);
  expect(await count(page)).toBe(3);
  await page.keyboard.up("Space");
  await page.clock.runFor(100);
  expect(await count(page)).toBe(3);
  await page.keyboard.press("Enter");
  expect(await count(page)).toBe(4);
  await page.clock.runFor(200);
  expect(await count(page)).toBe(4);
});

test("disabling or removing the button stops a pending repeat", async ({ page }) => {
  await mount(page);
  await pointer(page, "pointerdown");
  expect(await count(page)).toBe(1);
  await page.locator("#probe").evaluate(async (el: any) => {
    el.disabled = true;
    await el.updateComplete;
  });
  await page.clock.runFor(200);
  expect(await count(page)).toBe(1);
  await page.locator("#probe").evaluate(async (el: any) => {
    el.disabled = false;
    await el.updateComplete;
  });
  await pointer(page, "pointerdown");
  expect(await count(page)).toBe(2);
  await page.locator("#probe").evaluate((el) => el.remove());
  await page.clock.runFor(200);
  expect(await count(page)).toBe(2);
});

test("the Gallery sample counts actual held pointer invocations", async ({ page }) => {
  await page.goto("/index.html?page=RepeatButton");
  const repeat = page.locator(".sample-frame winui-repeat-button");
  await repeat.waitFor();
  await repeat.evaluate(async (el) => {
    const pending: Promise<unknown>[] = [];
    for (let node: Element | null = el; node; node = node.parentElement) {
      for (const animation of node.getAnimations()) {
        pending.push(animation.finished.catch(() => null));
      }
    }
    await Promise.all(pending);
  });
  await repeat.evaluate((el: any) => {
    el.delay = 60;
    el.interval = 33;
  });
  await page.clock.install();
  await page.clock.pauseAt(new Date(Date.now() + 1000));
  const button = repeat.locator("button");
  const bounds = await button.boundingBox();
  if (!bounds) throw new Error("RepeatButton has no pointer target");
  await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
  await page.mouse.down();
  const output = () =>
    repeat.evaluate((el) => el.parentElement?.querySelector("winui-text-block")?.textContent ?? "");
  expect(await output()).toBe("Number of clicks: 1");
  await page.clock.runFor(60);
  expect(await output()).toBe("Number of clicks: 2");
  await page.clock.runFor(33);
  expect(await output()).toBe("Number of clicks: 3");
  await page.mouse.up();
  await page.clock.runFor(100);
  expect(await output()).toBe("Number of clicks: 3");
});
