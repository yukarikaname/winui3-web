import { test, expect, type Page } from "@playwright/test";

/* Geometry and behaviour for winui-flip-view, winui-pager-control and winui-pips-pager.
   Every number asserted here is quoted from the WinUI source in the component's header. */

test.beforeEach(async ({ page }) => {
  await page.goto("/tests/fixture.html");
});

async function mount(page: Page, tag: string, attrs: Record<string, string> = {}, inner = "") {
  await page.evaluate(
    ({ tag, attrs, inner }) => {
      document.querySelector("#probe")?.remove();
      const el = document.createElement(tag);
      el.id = "probe";
      for (const [name, value] of Object.entries(attrs)) el.setAttribute(name, value);
      el.innerHTML = inner;
      document.body.append(el);
    },
    { tag, attrs, inner },
  );
  await settle(page);
}

async function settle(page: Page) {
  await page.evaluate(async () => {
    const el = document.querySelector("#probe") as HTMLElement & {
      updateComplete?: Promise<unknown>;
    };
    if (el.updateComplete) await el.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
    if (el.updateComplete) await el.updateComplete;
  });
}

function computed(page: Page, selector: string, prop: string, pseudo?: string) {
  return page.evaluate(
    ({ selector, prop, pseudo }) => {
      const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
      const el = host.shadowRoot.querySelector(selector);
      if (!el) return null;
      return getComputedStyle(el, pseudo ?? null).getPropertyValue(prop);
    },
    { selector, prop, pseudo },
  );
}

function hostStyle(page: Page, prop: string) {
  return page.evaluate((prop) => {
    const host = document.querySelector("#probe") as HTMLElement;
    return getComputedStyle(host).getPropertyValue(prop);
  }, prop);
}

function boxes(page: Page, selector: string) {
  return page.evaluate((selector) => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    return [...host.shadowRoot.querySelectorAll(selector)].map((node) => {
      const rect = (node as HTMLElement).getBoundingClientRect();
      return {
        x: rect.x,
        y: rect.y,
        width: rect.width,
        height: rect.height,
        label: node.getAttribute("aria-label"),
        current: node.getAttribute("aria-current"),
        disabled: (node as HTMLButtonElement).disabled,
        display: getComputedStyle(node).display,
        opacity: getComputedStyle(node).opacity,
      };
    });
  }, selector);
}

function state(page: Page) {
  return page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { selected: number };
    return {
      selected: host.selected,
      pages: [...document.querySelectorAll("winui-flip-view-item")].map((item) => item.hidden),
    };
  });
}

const pages = (count: number) =>
  Array.from(
    { length: count },
    (_, index) => `<winui-flip-view-item>${index + 1}</winui-flip-view-item>`,
  ).join("");

test("flip view hides a navigation button at either end", async ({ page }) => {
  await mount(page, "winui-flip-view", {}, pages(3));

  /* FlipView_themeresources.xaml:300-301 - 16x38, Margin 1, ControlCornerRadius. */
  expect(await computed(page, ".nav", "width")).toBe("16px");
  expect(await computed(page, ".nav", "height")).toBe("38px");
  expect(await computed(page, ".nav", "border-radius")).toBe("4px");
  expect(await computed(page, ".nav", "font-size")).toBe("8px");

  /* FlipView_Partial.cpp:1251-1278 - Collapsed on the first and on the last page. */
  let nav = await boxes(page, ".nav");
  expect(nav.map((item) => item.display)).toEqual(["none", "grid"]);
  expect(await state(page)).toEqual({ selected: 0, pages: [false, true, true] });

  await page.locator(".nav.next").click();
  await settle(page);
  nav = await boxes(page, ".nav");
  expect(nav.map((item) => item.display)).toEqual(["grid", "grid"]);
  expect(await state(page)).toEqual({ selected: 1, pages: [true, false, true] });

  await page.locator(".nav.next").click();
  await settle(page);
  nav = await boxes(page, ".nav");
  expect(nav.map((item) => item.display)).toEqual(["grid", "none"]);
  expect(await state(page)).toEqual({ selected: 2, pages: [true, true, false] });

  /* No wrapping: the last page keeps the selection, the button is gone. */
  await page.locator(".nav.previous").click();
  await settle(page);
  expect((await state(page)).selected).toBe(1);
});

test("flip view keeps the navigation buttons one pixel inside the edges", async ({ page }) => {
  const tall = [1, 2, 3]
    .map((item) => `<winui-flip-view-item style="height: 120px">${item}</winui-flip-view-item>`)
    .join("");
  await mount(page, "winui-flip-view", {}, tall);
  const frame = await page.evaluate(() => {
    const rect = document.querySelector("#probe")!.getBoundingClientRect();
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
  });

  /* Margin="1" and VerticalAlignment="Center" (FlipView_themeresources.xaml:300-301); the
     38px box centred on a 120px view starts 41px down. */
  let nav = await boxes(page, ".nav");
  expect(nav[1].x + nav[1].width).toBe(frame.x + frame.width - 1);
  expect(nav[1].y).toBe(frame.y + frame.height / 2 - 19);

  await page.locator('[part="next"]').click();
  await settle(page);
  nav = await boxes(page, ".nav");
  expect(nav[0].x).toBe(frame.x + 1);
  expect(nav[0].y).toBe(nav[1].y);
});

test("flip view navigation keys clamp instead of wrapping", async ({ page }) => {
  await mount(page, "winui-flip-view", {}, pages(4));
  await page.locator("#probe").focus();

  /* FlipViewItem_Partial.cpp:153-232 -> Selector_Partial.cpp:3768-3771. */
  await page.keyboard.press("End");
  await settle(page);
  expect((await state(page)).selected).toBe(3);
  await page.keyboard.press("ArrowRight");
  expect((await state(page)).selected).toBe(3);
  await page.keyboard.press("PageDown");
  expect((await state(page)).selected).toBe(3);

  await page.keyboard.press("Home");
  await settle(page);
  expect((await state(page)).selected).toBe(0);
  await page.keyboard.press("ArrowLeft");
  expect((await state(page)).selected).toBe(0);

  await page.keyboard.press("ArrowRight");
  await settle(page);
  expect((await state(page)).selected).toBe(1);
  await page.keyboard.press("PageUp");
  await settle(page);
  expect((await state(page)).selected).toBe(0);

  /* Up/Down are a no-op for a horizontal FlipView (FlipViewItem_Partial.cpp:191-196). */
  await page.keyboard.press("ArrowDown");
  expect((await state(page)).selected).toBe(0);
});

test("flip view scales the arrow, not the button, while pressed", async ({ page }) => {
  await mount(page, "winui-flip-view", {}, pages(3));
  const button = page.locator(".nav.next");
  const before = await computed(page, ".nav.next", "background-color");
  await button.hover();
  expect(await computed(page, ".nav.next", "background-color")).toBe(before);
  await page.mouse.down();
  const pressed = await computed(page, ".nav.next .icon", "transform");
  const buttonPressed = await computed(page, ".nav.next", "transform");
  await page.mouse.up();
  /* FlipView_themeresources.xaml:125-140 animates the FontIcon's ScaleTransform. */
  expect(pressed).toBe("matrix(0.875, 0, 0, 0.875, 0, 0)");
  expect(buttonPressed).toBe("none");
});

test("pips pager draws 12x24 pip buttons with a 12px pitch", async ({ page }) => {
  await mount(page, "winui-pips-pager");

  /* PipsPager_themeresources.xaml:95-96 - 12 wide, 24 high. */
  const pip = (await boxes(page, ".pip"))[0];
  expect(pip.width).toBe(12);
  expect(pip.height).toBe(24);

  /* The same CircleFill glyph at 4px and 6px (:107-108); its disc is 0.9375em. */
  expect(await computed(page, '.pip:not([aria-current="true"])', "font-size")).toBe("4px");
  // The disc is 0.9375em, so engines may round the computed length slightly.
  expect(
    parseFloat(await computed(page, '.pip:not([aria-current="true"])', "width", "::before")),
  ).toBeCloseTo(3.75, 1);
  expect(await computed(page, '.pip[aria-current="true"]', "font-size")).toBe("6px");
  expect(
    parseFloat(await computed(page, '.pip[aria-current="true"]', "width", "::before")),
  ).toBeCloseTo(5.625, 1);

  /* PipsPager.xaml:99-101 - a StackLayout without spacing: the box is the pitch. */
  expect(await hostStyle(page, "gap")).toBe("0px");
  const all = await boxes(page, ".pip");
  expect(all.map((item) => item.x - all[0].x)).toEqual([0, 12, 24, 36, 48]);

  /* PipsPager.idl:47-53 - five landing pips by default, the first one selected. */
  expect(all.length).toBe(5);
  expect(all.map((item) => item.current)).toEqual(["true", "false", "false", "false", "false"]);
});

test("pips pager shows a window of MaxVisiblePips pips around the selection", async ({ page }) => {
  await mount(page, "winui-pips-pager", { pages: "10", selected: "5" });

  /* PipsPager.cpp:288-309 - at most MaxVisiblePips indicators, selected one centred. */
  const pips = await boxes(page, ".pip");
  expect(pips.length).toBe(5);
  expect(pips.map((item) => item.label)).toEqual(["4", "5", "6", "7", "8"]);
  expect(pips.map((item) => item.current)).toEqual(["false", "false", "true", "false", "false"]);

  await mount(page, "winui-pips-pager", { pages: "10", selected: "9" });
  expect((await boxes(page, ".pip")).map((item) => item.label)).toEqual(["6", "7", "8", "9", "10"]);

  await mount(page, "winui-pips-pager", { pages: "3" });
  expect((await boxes(page, ".pip")).map((item) => item.label)).toEqual(["1", "2", "3"]);

  await mount(page, "winui-pips-pager", { pages: "10", "max-visible-pips": "3", selected: "5" });
  expect((await boxes(page, ".pip")).map((item) => item.label)).toEqual(["5", "6", "7"]);
});

test("pips pager navigation arrows are collapsed until asked for", async ({ page }) => {
  /* PipsPager.idl:55-58 - both buttons default to Collapsed. */
  await mount(page, "winui-pips-pager", { pages: "5" });
  expect(await boxes(page, ".nav")).toEqual([]);

  /* PipsPager.cpp:200-236 - hidden and disabled at the edge, 24x24 with an 8px arrow. */
  await mount(page, "winui-pips-pager", {
    pages: "5",
    selected: "0",
    "previous-button-visibility": "visible",
    "next-button-visibility": "visible",
  });
  let nav = await boxes(page, ".nav");
  expect(nav.length).toBe(2);
  expect(nav.map((item) => [item.width, item.height, item.opacity])).toEqual([
    [24, 24, "0"],
    [24, 24, "1"],
  ]);
  expect(nav.map((item) => item.disabled)).toEqual([true, false]);

  await mount(page, "winui-pips-pager", {
    pages: "5",
    selected: "2",
    "previous-button-visibility": "visible",
    "next-button-visibility": "visible",
  });
  nav = await boxes(page, ".nav");
  expect(nav.map((item) => item.opacity)).toEqual(["1", "1"]);

  await page.locator('[part="next"]').click();
  await settle(page);
  expect((await boxes(page, ".pip")).map((item) => item.current)).toEqual([
    "false",
    "false",
    "false",
    "true",
    "false",
  ]);
});

test("pager control sizes the navigation and page buttons", async ({ page }) => {
  await mount(page, "winui-pager-control", { "display-mode": "buttonpanel", "page-count": "3" });

  /* PagerControl_themeresources.xaml:35-36 - 40x40 for the four arrows. */
  const nav = await boxes(page, ".nav");
  expect(nav.length).toBe(4);
  expect(nav.map((item) => [item.width, item.height])).toEqual([
    [40, 40],
    [40, 40],
    [40, 40],
    [40, 40],
  ]);

  /* PagerControl_themeresources.xaml:87-88 - page buttons are at least 32x20. */
  expect(await computed(page, ".page", "min-width")).toBe("32px");
  expect(await computed(page, ".page", "min-height")).toBe("20px");
  expect(await computed(page, ".panel", "gap")).toBe("5px");

  /* PagerControl.xaml:163 - a 2px accent line under the selected page, 1px radius. */
  const indicator = await boxes(page, ".indicator");
  expect(indicator.length).toBe(1);
  expect(indicator[0].height).toBe(2);
  expect(await computed(page, ".indicator", "background-color")).toBe("rgb(0, 103, 192)");
  expect(await computed(page, ".indicator", "border-radius")).toBe("1px");

  const items = await boxes(page, ".page");
  expect(items.map((item) => item.label)).toEqual([null, null, null]);
  expect(items.map((item) => item.width >= 32)).toEqual([true, true, true]);
  expect(items.map((item) => item.current)).toEqual(["true", "false", "false"]);
  expect(indicator[0].x).toBe(items[0].x);
  expect(indicator[0].width).toBe(items[0].width);
});

test("pager control disables the buttons at the ends and reports the page", async ({ page }) => {
  await mount(page, "winui-pager-control", { "display-mode": "buttonpanel", "page-count": "3" });
  await page.evaluate(() => {
    (window as unknown as { changes: number[] }).changes = [];
    document.querySelector("#probe")!.addEventListener("page-change", (event) => {
      (window as unknown as { changes: number[] }).changes.push(
        (event as CustomEvent<number>).detail,
      );
    });
  });

  /* PagerControl.cpp:440-466 - first/previous disabled on page 0, next/last off the end. */
  expect((await boxes(page, ".nav")).map((item) => item.disabled)).toEqual([
    true,
    true,
    false,
    false,
  ]);

  await page.locator('[part="next"]').click();
  await settle(page);
  expect((await boxes(page, ".page")).map((item) => item.current)).toEqual([
    "false",
    "true",
    "false",
  ]);

  await page.locator('[part="last"]').click();
  await settle(page);
  expect((await boxes(page, ".nav")).map((item) => item.disabled)).toEqual([
    false,
    false,
    true,
    true,
  ]);
  expect(await page.evaluate(() => (window as unknown as { changes: number[] }).changes)).toEqual([
    1, 2,
  ]);

  /* The indicator follows the selected page button. */
  const items = await boxes(page, ".page");
  expect((await boxes(page, ".indicator"))[0].x).toBe(items[2].x);

  await page.locator('[part="first"]').click();
  await settle(page);
  expect((await boxes(page, ".page")).map((item) => item.current)).toEqual([
    "true",
    "false",
    "false",
  ]);
});

test("pager control windows a long page list", async ({ page }) => {
  /* PagerControl.cpp:524-561 - below 8 pages every page is a button. */
  await mount(page, "winui-pager-control", { "display-mode": "buttonpanel", "page-count": "7" });
  expect((await boxes(page, ".page")).map((item) => item.current)).toEqual([
    "true",
    "false",
    "false",
    "false",
    "false",
    "false",
    "false",
  ]);

  /* PagerControl.cpp:600-618 - the first five pages plus the last one. */
  await mount(page, "winui-pager-control", {
    "display-mode": "buttonpanel",
    "page-count": "20",
    selected: "2",
  });
  expect((await boxes(page, ".page")).length).toBe(6);
  expect((await boxes(page, ".ellipsis")).length).toBe(1);
  expect((await boxes(page, ".page")).map((item) => item.current)).toEqual([
    "false",
    "false",
    "true",
    "false",
    "false",
    "false",
  ]);

  /* PagerControl.cpp:656-690 - the three pages around the selection. */
  await mount(page, "winui-pager-control", {
    "display-mode": "buttonpanel",
    "page-count": "20",
    selected: "10",
  });
  expect((await boxes(page, ".ellipsis")).length).toBe(2);
  expect((await boxes(page, ".page")).map((item) => item.current)).toEqual([
    "false",
    "true",
    "false",
    "false",
    "false",
  ]);

  /* PagerControl.cpp:621-653 - the last five pages. */
  await mount(page, "winui-pager-control", {
    "display-mode": "buttonpanel",
    "page-count": "20",
    selected: "19",
  });
  expect((await boxes(page, ".ellipsis")).length).toBe(1);
  expect((await boxes(page, ".page")).map((item) => item.current)).toEqual([
    "false",
    "false",
    "false",
    "false",
    "false",
    "true",
  ]);
});
