import { test, expect } from "@playwright/test";

async function mount(page: import("@playwright/test").Page, transitions?: string) {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async (transitions) => {
    const popup = document.createElement("winui-popup") as any;
    popup.id = "probe";
    if (transitions) popup.setAttribute("child-transitions", transitions);
    document.body.append(popup);
    await popup.updateComplete;
    popup.hidden = false;
    await popup.updateComplete;
  }, transitions);
}

test("Popup plays no transition when ChildTransitions is empty", async ({ page }) => {
  await mount(page);
  expect(await page.locator("#probe").evaluate((el) => el.getAnimations().length)).toBe(0);
});

test("PopupThemeTransition uses the 250ms entrance", async ({ page }) => {
  await mount(page, "PopupThemeTransition");
  const animation = await page.locator("#probe").evaluate((el) => {
    const animation = el.getAnimations()[0] as Animation;
    return {
      duration: (animation.effect as KeyframeEffect).getTiming().duration,
      frames: (animation.effect as KeyframeEffect).getKeyframes().map((frame) => frame.transform),
    };
  });
  expect(animation.duration).toBe(250);
  expect(animation.frames).toEqual(["translateY(50px)", "translateY(0px)"]);
});
