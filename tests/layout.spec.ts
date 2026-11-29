import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, tag: string, props: Record<string, string> = {}, html = "") {
  await page.goto("/tests/fixture.html");
  await page.evaluate(
    ({ tag, props, html }) => {
      const el = document.createElement(tag);
      el.id = "probe";
      for (const [name, value] of Object.entries(props)) el.setAttribute(name, value);
      if (html) el.innerHTML = html;
      document.body.append(el);
    },
    { tag, props, html },
  );
  await page.evaluate(async () => {
    const el = document.querySelector("#probe") as HTMLElement & {
      updateComplete?: Promise<unknown>;
      shadowRoot: ShadowRoot;
    };
    if (el.updateComplete) await el.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
    const style = document.createElement("style");
    style.textContent =
      "*, ::before, ::after { transition-duration: 0s !important; animation-duration: 0s !important; }";
    el.shadowRoot.append(style);
  });
}

type Box = {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
  cx: number;
  cy: number;
};

async function boxes(page: Page, selector: string): Promise<Box[]> {
  return page.evaluate((selector) => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const nodes =
      selector === ":host"
        ? [host]
        : [...host.shadowRoot.querySelectorAll(selector), ...host.querySelectorAll(selector)];
    return [...new Set(nodes)].map((node) => {
      const rect = node.getBoundingClientRect();
      return {
        left: rect.left,
        top: rect.top,
        right: rect.right,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height,
        cx: rect.left + rect.width / 2,
        cy: rect.top + rect.height / 2,
      };
    });
  }, selector);
}

test("button box and check box label follow the theme metrics", async ({ page }) => {
  await mount(page, "winui-button", {}, "Button");
  const [button] = await boxes(page, ":host");
  expect(button.height).toBeGreaterThanOrEqual(32);
  expect(button.width).toBeGreaterThanOrEqual(40);

  await mount(page, "winui-checkbox", {}, "Label");
  const [box] = await boxes(page, ".box");
  expect(box.width).toBeCloseTo(20, 0);
  expect(box.height).toBeCloseTo(20, 0);
});

test("toggle switch knob travels between the source insets", async ({ page }) => {
  await mount(page, "winui-toggle-switch", {}, "On");
  const [track] = await boxes(page, ".track");
  const [off] = await boxes(page, ".knob-off");
  expect(track.width).toBeCloseTo(40, 0);
  expect(track.height).toBeCloseTo(20, 0);
  expect(off.cx - track.left).toBeCloseTo(9.5, 0);

  await page.locator("#probe button").click();
  await page.waitForTimeout(800);
  const [on] = await boxes(page, ".knob-on");
  expect(track.right - on.cx).toBeCloseTo(10.5, 0);
});

test("slider thumb centre runs inside the track by half its width", async ({ page }) => {
  // Slider's template keeps the 18px thumb inside the track: its centre runs 9..width-9.
  await mount(page, "winui-slider", { value: "0", min: "0", max: "10" });
  let [track] = await boxes(page, ".track");
  let [thumb] = await boxes(page, ".thumb");
  expect(thumb.cx).toBeCloseTo(track.left + 9, 0);

  await mount(page, "winui-slider", { value: "5", min: "0", max: "10" });
  [track] = await boxes(page, ".track");
  [thumb] = await boxes(page, ".thumb");
  expect(thumb.cx).toBeCloseTo(track.cx, 0);

  await mount(page, "winui-slider", { value: "10", min: "0", max: "10" });
  [track] = await boxes(page, ".track");
  [thumb] = await boxes(page, ".thumb");
  expect(thumb.cx).toBeCloseTo(track.right - 9, 0);
});

test("combo box list is anchored to the trigger", async ({ page }) => {
  await mount(
    page,
    "winui-combo-box",
    { placeholder: "Pick" },
    '<winui-combo-box-item value="a">A</winui-combo-box-item><winui-combo-box-item value="b">B</winui-combo-box-item>',
  );
  const [button] = await boxes(page, "button");
  await page.locator("#probe button").click();
  await page.waitForTimeout(400);
  const [list] = await boxes(page, ".list");
  expect(list.left).toBeCloseTo(button.left, 0);
  expect(list.top).toBeCloseTo(button.bottom + 4, 0);
  expect(list.width).toBeCloseTo(button.width, 0);
});

test("tab strip and list rows stack along the expected axis", async ({ page }) => {
  await mount(
    page,
    "winui-tab-view",
    {},
    "<winui-tab-view-item heading='A'>A</winui-tab-view-item><winui-tab-view-item heading='B'>B</winui-tab-view-item>",
  );
  const tabs = await boxes(page, ".tab");
  expect(tabs.length).toBe(2);
  expect(tabs[1].left).toBeGreaterThanOrEqual(tabs[0].right);
  const [strip] = await boxes(page, ".strip");
  const [content] = await boxes(page, ".content");
  expect(content.top).toBeGreaterThanOrEqual(strip.bottom);

  await mount(
    page,
    "winui-list-view",
    {},
    "<winui-list-view-item>One</winui-list-view-item><winui-list-view-item>Two</winui-list-view-item>",
  );
  const rows = await boxes(page, "winui-list-view-item");
  expect(rows[0].height).toBeCloseTo(40, 0);
  expect(rows[1].top).toBeCloseTo(rows[0].bottom, 0);
});

test("grid view wraps items with the source margin", async ({ page }) => {
  await mount(
    page,
    "winui-grid-view",
    {},
    "<winui-list-view-item>A</winui-list-view-item><winui-list-view-item>B</winui-list-view-item>",
  );
  const items = await boxes(page, "winui-list-view-item");
  expect(items[0].top).toBeCloseTo(items[1].top, 0);
  expect(items[1].left - items[0].right).toBeCloseTo(4, 0);
});

test("navigation selection indicator sits on the item row", async ({ page }) => {
  await mount(
    page,
    "winui-navigation-view",
    {},
    '<winui-navigation-item value="a">A</winui-navigation-item><winui-navigation-item value="b">B</winui-navigation-item>',
  );
  await page.evaluate(async () => {
    const nav = document.querySelector("#probe") as HTMLElement & {
      selected: string;
      updateComplete: Promise<unknown>;
    };
    nav.selected = "a";
    await nav.updateComplete;
  });
  const measure = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("#probe winui-navigation-item")].map((item) => {
        const el = item as HTMLElement & { shadowRoot: ShadowRoot };
        const button = el.shadowRoot.querySelector("button")!.getBoundingClientRect();
        const indicator = el.shadowRoot.querySelector(".indicator")!.getBoundingClientRect();
        return {
          selected: el.hasAttribute("selected"),
          button: { left: button.left, cy: button.top + button.height / 2 },
          indicator: { left: indicator.left, cy: indicator.top + indicator.height / 2 },
        };
      }),
    );
  let rows = await measure();
  expect(Math.abs(rows[0].indicator.left - rows[0].button.left)).toBeLessThanOrEqual(0.5);
  expect(Math.abs(rows[0].indicator.cy - rows[0].button.cy)).toBeLessThanOrEqual(0.5);

  await page.evaluate(async () => {
    const nav = document.querySelector("#probe") as HTMLElement & {
      selected: string;
      updateComplete: Promise<unknown>;
    };
    nav.selected = "b";
    await nav.updateComplete;
  });
  await page.waitForTimeout(700);
  rows = await measure();
  expect(rows[1].selected).toBe(true);
  expect(Math.abs(rows[1].indicator.left - rows[1].button.left)).toBeLessThanOrEqual(0.5);
  expect(Math.abs(rows[1].indicator.cy - rows[1].button.cy)).toBeLessThanOrEqual(0.5);
});

test("a collapsed group marks itself when a child is selected", async ({ page }) => {
  await mount(
    page,
    "winui-navigation-view",
    {},
    '<winui-navigation-item id="group" value="group" expandable>Group<winui-navigation-item slot="children" id="child" value="child">Child</winui-navigation-item></winui-navigation-item>',
  );
  await page.evaluate(async () => {
    const nav = document.querySelector("#probe") as HTMLElement & {
      selected: string;
      open: boolean;
      updateComplete: Promise<unknown>;
    };
    nav.open = true;
    nav.selected = "child";
    await nav.updateComplete;
  });
  const state = () =>
    page.evaluate(() => {
      const group = document.querySelector("#group") as HTMLElement & { shadowRoot: ShadowRoot };
      const child = document.querySelector("#child") as HTMLElement & { shadowRoot: ShadowRoot };
      const indicator = (el: typeof group) =>
        el.shadowRoot.querySelector(".indicator") as HTMLElement;
      return {
        groupChildSelected: group.hasAttribute("child-selected"),
        groupExpanded: group.hasAttribute("expanded"),
        groupOpacity: getComputedStyle(indicator(group)).opacity,
        childOpacity: getComputedStyle(indicator(child)).opacity,
        childVisible: child.offsetParent !== null,
        groupButton: group.shadowRoot.querySelector("button")!.getBoundingClientRect().top,
        groupIndicator: indicator(group).getBoundingClientRect().top,
      };
    });
  let value = await state();
  expect(value.groupChildSelected).toBe(true);
  expect(value.groupOpacity).toBe("1");
  expect(value.childVisible).toBe(false);
  expect(Math.abs(value.groupIndicator - value.groupButton)).toBeLessThanOrEqual(12);

  await page.waitForTimeout(300);
  await page.evaluate(async () => {
    (document.querySelector("#group") as HTMLElement & { shadowRoot: ShadowRoot }).shadowRoot
      .querySelector<HTMLElement>(".chevron")!
      .click();
  });
  await page.waitForTimeout(900);
  value = await state();
  expect(value.groupExpanded).toBe(true);
  expect(value, JSON.stringify(value)).toMatchObject({
    groupOpacity: "0",
    childOpacity: "1",
    childVisible: true,
  });
});
