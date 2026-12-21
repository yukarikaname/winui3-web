import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page) {
  await page.goto("/tests/fixture.html");
  await page.evaluate(() => {
    const host = document.createElement("winui-pull-to-refresh") as any;
    host.id = "probe";
    host.innerHTML =
      "<div style='height:50px;overflow:auto'><div style='height:200px'>Content</div></div>";
    document.body.append(host);
  });
  await page.evaluate(async () => await (document.querySelector("#probe") as any).updateComplete);
}

async function drag(page: Page, distance: number, end: "up" | "cancel" | "none" = "up") {
  await page.locator("#probe").evaluate(
    (el, { distance, end }) => {
      const content = el.shadowRoot!.querySelector(".content")!;
      const fire = (type: string, y: number) =>
        content.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            button: 0,
            isPrimary: true,
            pointerId: 7,
            clientY: y,
          }),
        );
      fire("pointerdown", 0);
      fire("pointermove", distance);
      if (end !== "none") fire(end === "up" ? "pointerup" : "pointercancel", distance);
    },
    { distance, end },
  );
}

async function endPointer(page: Page, type: "pointerup" | "pointercancel", distance = 81) {
  await page.locator("#probe").evaluate(
    (el, { type, distance }) => {
      el.shadowRoot!.querySelector(".content")!.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          button: 0,
          isPrimary: true,
          pointerId: 7,
          clientY: distance,
        }),
      );
    },
    { type, distance },
  );
}

test("exactly 80px does not pass the source execution ratio", async ({ page }) => {
  await mount(page);
  await drag(page, 79, "none");
  expect(await page.locator("#probe").evaluate((el: any) => el.state)).toBe("interacting");
  await drag(page, 80);
  expect(await page.locator("#probe").evaluate((el: any) => el.state)).toBe("idle");
  expect(await page.locator("#probe").evaluate((el: any) => el.refreshing)).toBe(false);
});

test("Pending raises RefreshRequested and the deferral completes to Idle", async ({ page }) => {
  await mount(page);
  await page.locator("#probe").evaluate((el) => {
    (window as any).states = [];
    (window as any).legacy = 0;
    el.addEventListener("refresh-state-change", (event) =>
      (window as any).states.push((event as CustomEvent).detail.newState),
    );
    el.addEventListener("refresh", () => (window as any).legacy++);
    el.addEventListener("refresh-requested", (event) => {
      (window as any).deferral = (event as CustomEvent).detail.getDeferral();
    });
  });
  await drag(page, 81, "none");
  expect(await page.locator("#probe").evaluate((el: any) => el.state)).toBe("pending");
  await endPointer(page, "pointercancel");
  expect(await page.locator("#probe").evaluate((el: any) => el.state)).toBe("refreshing");
  expect(await page.locator("#probe").evaluate((el: any) => el.refreshing)).toBe(true);
  expect(await page.evaluate(() => (window as any).legacy)).toBe(1);
  expect(
    await page.locator("#probe").evaluate((el) => el.style.getPropertyValue("--pull-offset")),
  ).toBe("80px");
  await page.evaluate(() => (window as any).deferral.complete());
  expect(await page.locator("#probe").evaluate((el: any) => el.state)).toBe("idle");
  expect(await page.evaluate(() => (window as any).states)).toEqual([
    "pending",
    "refreshing",
    "idle",
  ]);
});

test("RequestRefresh without a held deferral completes after handlers return", async ({ page }) => {
  await mount(page);
  await page.locator("#probe").evaluate((el: any) => el.requestRefresh());
  expect(await page.locator("#probe").evaluate((el: any) => el.state)).toBe("idle");
  expect(await page.locator("#probe").evaluate((el: any) => el.refreshing)).toBe(false);
});

test("an external refreshing change keeps the source scale and rotation", async ({ page }) => {
  await mount(page);
  await page.locator("#probe").evaluate(async (el: any) => {
    el.refreshing = true;
    await el.updateComplete;
  });
  const animation = await page.locator("#probe").evaluate((el) => {
    const bar = el.shadowRoot!.querySelector("winui-progress-bar")!;
    const indicator = el.shadowRoot!.querySelector(".indicator")!;
    return {
      scale: bar.getAnimations().map((a) => (a.effect as KeyframeEffect).getTiming().duration),
      rotation: indicator
        .getAnimations()
        .map((a) => (a.effect as KeyframeEffect).getTiming().duration),
    };
  });
  expect(animation.scale).toEqual([300]);
  expect(animation.rotation).toEqual([500]);
  await page.locator("#probe").evaluate(async (el: any) => {
    el.refreshing = false;
    await el.updateComplete;
  });
  expect(
    await page
      .locator("#probe")
      .evaluate((el) => el.shadowRoot!.querySelector(".indicator")!.getAnimations().length),
  ).toBe(0);
});

test("a scrolled child and a disconnected drag do not request refresh", async ({ page }) => {
  await mount(page);
  await page.locator("#probe").evaluate((el) => {
    (
      el.shadowRoot!.querySelector(".content slot")!.assignedElements()[0] as HTMLElement
    ).scrollTop = 20;
    (window as any).requested = 0;
    el.addEventListener("refresh-requested", () => (window as any).requested++);
  });
  await drag(page, 90);
  expect(await page.evaluate(() => (window as any).requested)).toBe(0);
  await page.locator("#probe").evaluate((el) => {
    (
      el.shadowRoot!.querySelector(".content slot")!.assignedElements()[0] as HTMLElement
    ).scrollTop = 0;
  });
  await drag(page, 40, "none");
  await page.locator("#probe").evaluate((el) => el.remove());
  await page.evaluate(() => {
    document.dispatchEvent(new PointerEvent("pointerup", { pointerId: 7, bubbles: true }));
  });
  expect(await page.evaluate(() => (window as any).requested)).toBe(0);
});

test("RefreshContainer is rendered by the Gallery sample renderer", async ({ page }) => {
  await page.goto("/index.html?page=PullToRefresh");
  /* The dump renders Example1's container; Example2's is built by the code-behind
     (PullToRefreshPage.xaml.cs:47-100), which the sample binder reproduces, so the page
     carries two. */
  await expect(page.locator(".sample-frame winui-pull-to-refresh")).toHaveCount(2);
  await expect(page.locator(".sample-frame winui-pull-to-refresh .content").first()).toBeVisible();
});
