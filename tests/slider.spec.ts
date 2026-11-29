import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, props: Record<string, string>) {
  await page.evaluate((props) => {
    document.querySelector("#probe")?.remove();
    const el = document.createElement("winui-slider");
    el.id = "probe";
    el.style.width = "240px";
    for (const [name, value] of Object.entries(props)) el.setAttribute(name, value);
    document.body.append(el);
  }, props);
  await page.evaluate(async () => {
    const el = document.querySelector("#probe") as HTMLElement & {
      updateComplete: Promise<unknown>;
    };
    await el.updateComplete;
  });
}

const bars = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll("#probe")].flatMap((host) =>
      [...(host.shadowRoot?.querySelectorAll(".ticks") ?? [])].map((bar) => {
        const rect = bar.getBoundingClientRect();
        const style = getComputedStyle(bar);
        return {
          where: bar.className.replace("ticks ", ""),
          top: Math.round(rect.top - host.getBoundingClientRect().top),
          height: Math.round(rect.height),
          size: style.backgroundSize,
          intervals: style.getPropertyValue("--slider-intervals").trim(),
        };
      }),
    ),
  );

test("TickPlacement=Outside draws a 4px bar above and below the track", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await mount(page, {
    min: "0",
    max: "100",
    value: "40",
    "tick-frequency": "10",
    "tick-placement": "Outside",
  });
  const drawn = await bars(page);
  // SliderHorizontalHeight 32 = 14 + 4 track + 14; the bars sit 4px off the track.
  expect(drawn.map((bar) => [bar.where, bar.top, bar.height])).toEqual([
    ["top", 6, 4],
    ["bottom", 22, 4],
  ]);
  expect(drawn[0].intervals).toBe("10");
});

test("TickPlacement picks the side and Inline sits on the track", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await mount(page, { "tick-frequency": "5", "tick-placement": "TopLeft" });
  expect((await bars(page)).map((bar) => bar.where)).toEqual(["top"]);

  await mount(page, { "tick-frequency": "5", "tick-placement": "BottomRight" });
  expect((await bars(page)).map((bar) => bar.where)).toEqual(["bottom"]);

  await mount(page, { "tick-frequency": "5", "tick-placement": "Inline" });
  const inline = await bars(page);
  expect(inline.map((bar) => [bar.where, bar.top])).toEqual([["inline", 14]]);

  await mount(page, { "tick-frequency": "0", "tick-placement": "Outside" });
  expect(await bars(page)).toEqual([]);
});

test("the thumb stays inside the track and the fill ends on its centre", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await mount(page, {
    min: "0",
    max: "10",
    value: "10",
    "tick-frequency": "1",
    "tick-placement": "Outside",
  });
  const value = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const track = host.shadowRoot.querySelector(".track")!.getBoundingClientRect();
    const fill = host.shadowRoot.querySelector(".value")!.getBoundingClientRect();
    const thumb = host.shadowRoot.querySelector(".thumb")!.getBoundingClientRect();
    return {
      thumbRight: Math.round(thumb.right),
      trackRight: Math.round(track.right),
      fillRight: Math.round(fill.right),
      thumbCentre: Math.round(thumb.left + thumb.width / 2),
    };
  });
  expect(value.thumbRight).toBe(value.trackRight);
  expect(value.fillRight).toBe(value.thumbCentre);
});
