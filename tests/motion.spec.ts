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
    };
    if (el.updateComplete) await el.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
  });
}

const duration = (page: Page, selector: string) =>
  page.evaluate((selector) => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const element = selector ? host.shadowRoot.querySelector(selector) : host;
    return element ? getComputedStyle(element).transitionDuration : null;
  }, selector);

test("the navigation chevron rotates on the framework fast duration", async ({ page }) => {
  await mount(page, "winui-navigation-view");
  const value = await page.evaluate(async () => {
    const nav = document.querySelector("#probe") as HTMLElement & {
      shadowRoot: ShadowRoot;
      open: boolean;
      updateComplete: Promise<unknown>;
    };
    nav.open = true;
    await nav.updateComplete;
    const group = document.createElement("winui-navigation-item");
    group.setAttribute("value", "group");
    group.setAttribute("expandable", "");
    group.textContent = "Group";
    nav.append(group);
    await (nav as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    const item = group as HTMLElement & { shadowRoot: ShadowRoot };
    const chevron = item.shadowRoot.querySelector(".chevron") as HTMLElement;
    const before = getComputedStyle(chevron).transform;
    item.shadowRoot.querySelector<HTMLButtonElement>("button")!.click();
    await (item as unknown as { updateComplete: Promise<unknown> }).updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 40));
    return {
      duration: getComputedStyle(chevron).transitionDuration,
      before,
      during: getComputedStyle(chevron).transform,
      animations: chevron.getAnimations().length,
      expanded: item.hasAttribute("expanded"),
    };
  });
  expect(value.duration).toBe("0.167s");
  expect(value.expanded).toBe(true);
  expect(value.during).not.toBe(value.before);
  expect(value.animations).toBeGreaterThan(0);
});

test("the pane keeps SplitView open and close timings", async ({ page }) => {
  await mount(page, "winui-navigation-view");
  await page.evaluate(async () => {
    const nav = document.querySelector("#probe") as any;
    nav.open = false;
    await nav.updateComplete;
  });
  expect(await duration(page, null)).toBe("0.1s");
  await page.evaluate(() => {
    (document.querySelector("#probe") as HTMLElement & { open: boolean }).open = true;
  });
  await page.waitForTimeout(250);
  expect(await duration(page, null)).toBe("0.2s");
});

test("every popup plays its entrance animation", async ({ page }) => {
  const counts: Record<string, number> = {};
  const read = () =>
    page.evaluate(() => {
      const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
      const candidates: HTMLElement[] = [host];
      const walk = (root: ParentNode) => {
        for (const element of root.querySelectorAll<HTMLElement>("*")) {
          candidates.push(element);
          if (element.shadowRoot) walk(element.shadowRoot);
        }
      };
      walk(host);
      walk(host.shadowRoot);
      return candidates.reduce((count, element) => count + element.getAnimations().length, 0);
    });

  await mount(page, "winui-tooltip", { text: "Hint" }, "Target");
  await page.hover("#probe");
  await page.waitForTimeout(40);
  counts.tooltip = await read();

  await mount(
    page,
    "winui-combo-box",
    { placeholder: "Pick" },
    '<winui-combo-box-item value="a">A</winui-combo-box-item>',
  );
  await page.locator("#probe button").click();
  await page.waitForTimeout(40);
  counts.combo = await read();

  await mount(page, "winui-content-dialog", { heading: "Dialog" });
  await page.evaluate(() => document.querySelector("#probe")!.removeAttribute("hidden"));
  await page.waitForTimeout(40);
  counts.dialog = await read();

  await mount(
    page,
    "winui-menu-bar",
    {},
    '<winui-menu-bar-item><span slot="label">File</span><winui-menu-flyout><winui-menu-flyout-item>New</winui-menu-flyout-item></winui-menu-flyout></winui-menu-bar-item>',
  );
  await page.evaluate(() => {
    const item = document.querySelector("winui-menu-bar-item") as HTMLElement & {
      shadowRoot: ShadowRoot;
    };
    item.shadowRoot.querySelector<HTMLButtonElement>("button")!.click();
  });
  await page.waitForTimeout(40);
  counts.menu = await read();
  expect(counts, JSON.stringify(counts)).toMatchObject({
    tooltip: expect.any(Number),
    combo: expect.any(Number),
    dialog: expect.any(Number),
    menu: expect.any(Number),
  });
  for (const [name, count] of Object.entries(counts)) {
    expect(count, name).toBeGreaterThan(0);
  }
});

test("navigation group children expand and collapse on Expander's timings", async ({ page }) => {
  await mount(page, "winui-navigation-view");
  const read = (page: import("@playwright/test").Page) =>
    page.evaluate(async () => {
      const nav = document.querySelector("#probe") as HTMLElement & {
        open: boolean;
        updateComplete: Promise<unknown>;
        shadowRoot: ShadowRoot;
      };
      nav.open = true;
      await nav.updateComplete;
      const group = document.createElement("winui-navigation-item") as HTMLElement & {
        shadowRoot: ShadowRoot;
        expanded: boolean;
        updateComplete: Promise<unknown>;
      };
      group.setAttribute("value", "group");
      group.setAttribute("expandable", "");
      group.textContent = "Group";
      const child = document.createElement("winui-navigation-item");
      child.setAttribute("slot", "children");
      child.textContent = "Child";
      group.append(child);
      nav.append(group);
      await nav.updateComplete;
      group.shadowRoot.querySelector<HTMLButtonElement>("button")!.click();
      await group.updateComplete;
      const children = group.shadowRoot.querySelector(".children") as HTMLElement;
      const opening = children
        .getAnimations()
        .map((animation) => (animation.effect as KeyframeEffect).getTiming().duration);
      await new Promise((resolve) => setTimeout(resolve, 400));
      group.shadowRoot.querySelector<HTMLButtonElement>("button")!.click();
      await group.updateComplete;
      const closing = children
        .getAnimations()
        .map((animation) => (animation.effect as KeyframeEffect).getTiming().duration);
      return { opening, closing, expanded: group.expanded };
    });
  const value = await read(page);
  expect(value.opening).toContain(333);
  expect(value.closing).toContain(167);
  expect(value.expanded).toBe(false);
});

test("tree view and expander disclosures share Expander's timings", async ({ page }) => {
  const measure = (page: import("@playwright/test").Page, selector: string) =>
    page.evaluate((selector) => {
      const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
      const element = host.shadowRoot.querySelector(selector) as HTMLElement;
      return element
        .getAnimations()
        .map((animation) => (animation.effect as KeyframeEffect).getTiming().duration);
    }, selector);
  await mount(
    page,
    "winui-tree-view-item",
    { expandable: "" },
    'Root<winui-tree-view-item slot="children">Child</winui-tree-view-item>',
  );
  await page.evaluate(() => {
    (document.querySelector("#probe") as HTMLElement & { expanded: boolean }).expanded = true;
  });
  await page.waitForTimeout(20);
  const treeOpening = await measure(page, ".children");
  expect(treeOpening).toContain(333);
  await page.waitForTimeout(400);
  await page.evaluate(() => {
    (document.querySelector("#probe") as HTMLElement & { expanded: boolean }).expanded = false;
  });
  await page.waitForTimeout(20);
  expect(await measure(page, ".children")).toContain(167);

  await mount(page, "winui-expander", { heading: "More" }, "Body");
  await page.locator("#probe .header").click();
  await page.waitForTimeout(20);
  expect(await measure(page, ".content")).toContain(333);
  await page.waitForTimeout(400);
  await page.locator("#probe .header").click();
  await page.waitForTimeout(20);
  expect(await measure(page, ".content")).toContain(167);
});
