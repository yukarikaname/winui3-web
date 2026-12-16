import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, props: Record<string, string> = {}) {
  await page.goto("/tests/fixture.html");
  await page.evaluate((props) => {
    const el = document.createElement("winui-progress-ring");
    el.id = "probe";
    for (const [name, value] of Object.entries(props)) el.setAttribute(name, value);
    document.body.append(el);
  }, props);
  await page.evaluate(async () => await (document.querySelector("#probe") as any).updateComplete);
}

test("the active default uses the generated indeterminate geometry and keyframes", async ({
  page,
}) => {
  await mount(page);
  const probe = page.locator("#probe");
  const box = await probe.boundingBox();
  expect(box?.width).toBe(32);
  expect(box?.height).toBe(32);
  expect(await probe.evaluate((el) => getComputedStyle(el).minWidth)).toBe("16px");
  expect(await probe.evaluate((el) => getComputedStyle(el).minHeight)).toBe("16px");
  expect(await probe.evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
  await expect(probe).toHaveAttribute("role", "progressbar");
  await expect(probe).not.toHaveAttribute("aria-valuenow", /.*/);
  await expect(probe.locator("svg")).toHaveAttribute("viewBox", "0 0 80 80");
  await expect(probe.locator(".track")).toHaveAttribute("r", "35");
  await expect(probe.locator(".track")).toHaveAttribute("stroke-width", "7.5");
  const animations = await probe.evaluate((el) =>
    [...el.shadowRoot!.querySelectorAll("*")]
      .flatMap((part) =>
        part.getAnimations().map((animation) => ({
          name: (animation as CSSAnimation).animationName,
          duration: (animation.effect as KeyframeEffect).getTiming().duration,
          iterations: (animation.effect as KeyframeEffect).getTiming().iterations,
        })),
      )
      .sort((a, b) => a.name.localeCompare(b.name)),
  );
  expect(animations).toEqual([
    { name: "winui-ring-grow", duration: 2000, iterations: Infinity },
    { name: "winui-ring-rotation", duration: 2000, iterations: Infinity },
    { name: "winui-ring-shrink", duration: 2000, iterations: Infinity },
  ]);
});

test("IsActive false applies the native Inactive opacity and stops the player", async ({
  page,
}) => {
  await mount(page, { "is-active": "false" });
  const probe = page.locator("#probe");
  expect(await probe.evaluate((el: any) => el.isActive)).toBe(false);
  expect(await probe.evaluate((el) => getComputedStyle(el).opacity)).toBe("0");
  await expect(probe).toHaveAttribute("aria-hidden", "true");
  expect(
    await probe.evaluate(
      (el) =>
        [...el.shadowRoot!.querySelectorAll("*")].flatMap((part) => part.getAnimations()).length,
    ),
  ).toBe(0);
});

test("determinate mode uses its own Lottie geometry and exposes RangeValue", async ({ page }) => {
  await mount(page, { indeterminate: "false", value: "50" });
  const probe = page.locator("#probe");
  await expect(probe.locator("svg")).toHaveAttribute("viewBox", "0 0 32 32");
  await expect(probe.locator(".indicator")).toHaveAttribute("stroke-dasharray", "50 50");
  const geometry = await probe.locator(".indicator").evaluate((el) => ({
    radius: Number(el.getAttribute("r")),
    stroke: Number(el.getAttribute("stroke-width")),
  }));
  expect(geometry.radius).toBeCloseTo(14.15999984, 6);
  expect(geometry.stroke).toBeCloseTo(2.65499997, 6);
  await expect(probe).toHaveAttribute("aria-valuemin", "0");
  await expect(probe).toHaveAttribute("aria-valuemax", "100");
  await expect(probe).toHaveAttribute("aria-valuenow", "50");

  const range = await probe.evaluate(async (el: any) => {
    el.value = 150;
    await el.updateComplete;
    const high = el.value;
    el.value = -5;
    await el.updateComplete;
    const low = el.value;
    el.min = 20;
    el.max = 10;
    await el.updateComplete;
    return { high, low, min: el.min, max: el.max, value: el.value };
  });
  expect(range).toEqual({ high: 100, low: 0, min: 20, max: 20, value: 20 });
});

test("increases play the source timeline while decreases jump immediately", async ({ page }) => {
  await mount(page, { indeterminate: "false", value: "0" });
  const probe = page.locator("#probe");
  const playing = await probe.evaluate(async (el: any) => {
    el.value = 50;
    await el.updateComplete;
    return el.shadowRoot
      .querySelector(".indicator")
      .getAnimations()
      .map((animation: Animation) => ({
        duration: (animation.effect as KeyframeEffect).getTiming().duration,
        frames: (animation.effect as KeyframeEffect).getKeyframes().length,
      }));
  });
  expect(playing).toEqual([{ duration: 1000, frames: 4 }]);
  const decreased = await probe.evaluate(async (el: any) => {
    el.value = 25;
    await el.updateComplete;
    const indicator = el.shadowRoot.querySelector(".indicator");
    return {
      value: el.value,
      dash: indicator.getAttribute("stroke-dasharray"),
      animations: indicator.getAnimations().length,
    };
  });
  expect(decreased).toEqual({ value: 25, dash: "25 75", animations: 0 });
});

test("Foreground and Background recolour the Lottie strokes", async ({ page }) => {
  await mount(page, {
    indeterminate: "false",
    value: "50",
    foreground: "#ff0000",
    background: "#d3d3d3",
  });
  const probe = page.locator("#probe");
  expect(await probe.locator(".indicator").evaluate((el) => getComputedStyle(el).stroke)).toBe(
    "rgb(255, 0, 0)",
  );
  expect(await probe.locator(".track").evaluate((el) => getComputedStyle(el).stroke)).toBe(
    "rgb(211, 211, 211)",
  );
  expect(await probe.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
    "rgba(0, 0, 0, 0)",
  );
});

test("the Gallery binds activity, progress and both background selectors", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ProgressRing");
  const rings = page.locator(".sample-frame winui-progress-ring");
  await expect(rings).toHaveCount(2);
  await expect(page.locator('.sample-frame [data-type="ProgressRing"]')).toHaveCount(0);
  const active = rings.first();
  const determinate = rings.nth(1);
  await expect(active).toHaveAttribute("is-active", "true");
  await expect(determinate).toHaveAttribute("indeterminate", "false");

  const toggle = page.locator(".sample-frame winui-toggle-switch").first();
  await toggle.locator("button").click();
  await expect(active).toHaveAttribute("is-active", "false");
  await toggle.locator("button").click();
  await expect(active).toHaveAttribute("is-active", "true");

  const number = page.locator(".sample-frame winui-number-box").first();
  await number.locator("input").fill("65");
  await number.locator("input").press("Enter");
  expect(await determinate.evaluate((el: any) => el.value)).toBe(65);

  const combos = page.locator(".sample-frame winui-combo-box");
  for (let index = 0; index < 2; index += 1) {
    const combo = combos.nth(index);
    await combo.locator("button.root").click();
    await combo.locator(".option").filter({ hasText: "LightGray" }).click();
    expect(await rings.nth(index).evaluate((el: any) => el.background)).toBe("#d3d3d3");
    expect(
      await rings
        .nth(index)
        .locator(".track")
        .evaluate((el) => getComputedStyle(el).stroke),
    ).toBe("rgb(211, 211, 211)");
  }
});

test("the ToggleSwitch sample also gets a real 32px ProgressRing", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ToggleSwitch");
  const ring = page.locator(".sample-frame winui-progress-ring");
  await expect(ring).toHaveCount(1);
  await expect(page.locator('.sample-frame [data-type="ProgressRing"]')).toHaveCount(0);
  await expect(ring).toBeVisible();
  const box = await ring.boundingBox();
  expect(box?.width).toBeCloseTo(32, 3);
  expect(box?.height).toBeCloseTo(32, 3);
});
