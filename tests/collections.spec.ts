import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, tag: string, html = "") {
  await page.goto("/tests/fixture.html");
  await page.evaluate(
    ({ tag, html }) => {
      const el = document.createElement(tag);
      el.id = "probe";
      if (html) el.innerHTML = html;
      document.body.append(el);
    },
    { tag, html },
  );
  await page.evaluate(async () => {
    const el = document.querySelector("#probe") as HTMLElement & {
      updateComplete?: Promise<unknown>;
    };
    if (el.updateComplete) await el.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
  });
}

test("pivot headers keep 48px, a 2px-inset pipe and 333ms colour transition", async ({ page }) => {
  await mount(
    page,
    "winui-pivot",
    '<winui-pivot-item heading="One">One</winui-pivot-item><winui-pivot-item heading="Two">Two</winui-pivot-item>',
  );
  const state = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const headers = [...host.shadowRoot.querySelectorAll<HTMLElement>(".header")];
    const first = headers[0];
    const pipe = getComputedStyle(first, "::after");
    return {
      height: Math.round(first.getBoundingClientRect().height),
      transition: getComputedStyle(first).transitionDuration,
      pipeHeight: pipe.height,
      pipeBottom: pipe.bottom,
      pipeOpacity: pipe.opacity,
      selectedOpacity: getComputedStyle(headers[0], "::after").opacity,
    };
  });
  expect(state.height).toBe(48);
  expect(state.transition).toBe("0.333s");
  expect(state.pipeHeight).toBe("3px");
  expect(state.pipeBottom).toBe("2px");
  expect(state.pipeOpacity).toBe("1");

  await page.locator("#probe .header").nth(1).click();
  await page.waitForTimeout(400);
  const selected = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const headers = [...host.shadowRoot.querySelectorAll<HTMLElement>(".header")];
    return headers.map((header) => getComputedStyle(header, "::after").opacity);
  });
  expect(selected).toEqual(["0", "1"]);
});

test("tab view tabs are 32px with the card fill and a fast hover fill", async ({ page }) => {
  await mount(
    page,
    "winui-tab-view",
    '<winui-tab-view-item heading="One">One</winui-tab-view-item><winui-tab-view-item heading="Two">Two</winui-tab-view-item>',
  );
  const before = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const tabs = [...host.shadowRoot.querySelectorAll<HTMLElement>(".tab")];
    const style = getComputedStyle(tabs[0]);
    return {
      height: Math.round(tabs[0].getBoundingClientRect().height),
      minWidth: style.minWidth,
      maxWidth: style.maxWidth,
      transition: style.transitionDuration,
      selectedFill: style.backgroundColor,
      unselectedFill: getComputedStyle(tabs[1]).backgroundColor,
    };
  });
  expect(before.height).toBe(32);
  expect(before.minWidth).toBe("100px");
  expect(before.maxWidth).toBe("240px");
  expect(before.transition).toContain("0.083s");
  expect(before.selectedFill).not.toBe(before.unselectedFill);

  await page.locator("#probe .tab").nth(1).hover();
  await page.waitForTimeout(120);
  const hover = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    return getComputedStyle(host.shadowRoot.querySelectorAll(".tab")[1]!).backgroundColor;
  });
  expect(hover).not.toBe(before.unselectedFill);
});

test("list rows are 40px, fill on hover/selection and keep the 3x16 bar", async ({ page }) => {
  await mount(page, "winui-list-view-item", "Row");
  const base = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const style = getComputedStyle(host);
    return {
      height: Math.round(host.getBoundingClientRect().height),
      padding: style.padding,
      transition: style.transitionDuration,
      fill: style.backgroundColor,
    };
  });
  expect(base.height).toBe(40);
  expect(base.padding).toBe("0px 12px 0px 16px");
  expect(base.transition).toContain("0.083s");

  await page.hover("#probe");
  await page.waitForTimeout(120);
  const hover = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement;
    return getComputedStyle(host).backgroundColor;
  });
  expect(hover).not.toBe(base.fill);

  await page.evaluate(() => document.querySelector("#probe")!.setAttribute("selected", ""));
  const selected = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const bar = getComputedStyle(host, "::before");
    return {
      fill: getComputedStyle(host).backgroundColor,
      width: bar.width,
      height: bar.height,
      left: bar.left,
    };
  });
  expect(selected.fill).not.toBe(base.fill);
  expect(selected.width).toBe("3px");
  expect(selected.height).toBe("16px");
  expect(selected.left).toBe("0px");
});

test("command bar keeps its 48px transparent row", async ({ page }) => {
  await mount(page, "winui-command-bar", "<winui-button>Run</winui-button>");
  const state = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement;
    const style = getComputedStyle(host);
    return {
      height: Math.round(host.getBoundingClientRect().height),
      background: style.backgroundColor,
      gap: style.gap,
    };
  });
  expect(state.height).toBe(48);
  expect(state.background).toBe("rgba(0, 0, 0, 0)");
  expect(state.gap).toBe("normal");
});

test("nested navigation hover fills the whole row, not just the label", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const nav = document.createElement("winui-navigation-view") as HTMLElement & {
      id: string;
      open: boolean;
      updateComplete: Promise<unknown>;
    };
    nav.id = "probe";
    nav.open = true;
    nav.innerHTML =
      '<winui-navigation-item id="group" value="group" expandable>Group<winui-navigation-item id="child" slot="children" value="child">Child</winui-navigation-item></winui-navigation-item>';
    document.body.append(nav);
    await nav.updateComplete;
    (document.querySelector("#group") as HTMLElement & { shadowRoot: ShadowRoot }).shadowRoot
      .querySelector<HTMLButtonElement>("button")!
      .click();
    await nav.updateComplete;
  });
  await page.waitForTimeout(400);
  const value = await page.evaluate(() => {
    const child = document.querySelector("#child") as HTMLElement & { shadowRoot: ShadowRoot };
    const host = child.getBoundingClientRect();
    const button = child.shadowRoot.querySelector("button")!.getBoundingClientRect();
    return {
      left: Math.round(button.left - host.left),
      right: Math.round(host.right - button.right),
      width: Math.round(button.width),
      host: Math.round(host.width),
    };
  });
  expect(value.left).toBe(4);
  expect(value.right).toBe(4);
  expect(value.width).toBe(value.host - 8);
});

test("top navigation flyout children fill the flyout row", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const nav = document.createElement("winui-navigation-view") as HTMLElement & {
      id: string;
      updateComplete: Promise<unknown>;
    };
    nav.id = "probe";
    nav.setAttribute("pane-display-mode", "top");
    nav.innerHTML =
      '<winui-navigation-item id="group" value="group" expandable>Group<winui-navigation-item id="child" slot="children" value="child">Child</winui-navigation-item></winui-navigation-item>';
    document.body.append(nav);
    await nav.updateComplete;
    (document.querySelector("#group") as HTMLElement & { shadowRoot: ShadowRoot }).shadowRoot
      .querySelector<HTMLButtonElement>("button")!
      .click();
    await nav.updateComplete;
  });
  await page.waitForTimeout(400);
  const value = await page.evaluate(() => {
    const child = document.querySelector("#child") as HTMLElement & { shadowRoot: ShadowRoot };
    const host = child.getBoundingClientRect();
    const button = child.shadowRoot.querySelector("button")!.getBoundingClientRect();
    return {
      host: Math.round(host.width),
      button: Math.round(button.width),
      left: Math.round(button.left - host.left),
      right: Math.round(host.right - button.right),
    };
  });
  expect(value.host).toBeGreaterThanOrEqual(200);
  expect(value.button).toBe(value.host - 8);
  expect(value.left).toBe(4);
  expect(value.right).toBe(4);
});

test("combo box keeps the widest option width when the selection changes", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const combo = document.createElement("winui-combo-box") as HTMLElement & {
      id: string;
      updateComplete: Promise<unknown>;
    };
    combo.id = "probe";
    combo.innerHTML =
      '<winui-combo-box-item value="short">Short</winui-combo-box-item><winui-combo-box-item value="long">A much longer option</winui-combo-box-item>';
    document.body.append(combo);
    await combo.updateComplete;
  });
  const width = () =>
    page.evaluate(() =>
      Math.round(document.querySelector("#probe")!.getBoundingClientRect().width),
    );
  const before = await width();
  await page.locator("#probe button").click();
  await page.waitForTimeout(250);
  await page.locator("#probe .option").first().click();
  await page.waitForTimeout(100);
  const short = await width();
  await page.locator("#probe button").click();
  await page.waitForTimeout(250);
  await page.locator("#probe .option").nth(1).click();
  await page.waitForTimeout(100);
  const long = await width();
  expect(short).toBe(before);
  expect(long).toBe(before);
});

test("toggle button keeps the elevation ring and drops it when pressed", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const button = document.createElement("winui-toggle-button") as HTMLElement & {
      id: string;
      updateComplete: Promise<unknown>;
    };
    button.id = "probe";
    button.textContent = "Toggle";
    document.body.append(button);
    await button.updateComplete;
  });
  const ring = () =>
    page.evaluate(() => {
      const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
      return getComputedStyle(host.shadowRoot.querySelector("button")!, "::after").backgroundImage;
    });
  expect(await ring()).toContain("linear-gradient");
  await page.hover("#probe button");
  await page.waitForTimeout(120);
  expect(await ring()).toContain("linear-gradient");
  const box = (await page.locator("#probe button").boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(120);
  expect(await ring()).toBe("none");
  await page.mouse.up();
});

test("a combo box measured while hidden fixes its width once shown", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const wrap = document.createElement("div");
    wrap.id = "wrap";
    wrap.style.display = "none";
    const combo = document.createElement("winui-combo-box") as HTMLElement & {
      id: string;
      updateComplete: Promise<unknown>;
    };
    combo.id = "probe";
    combo.innerHTML =
      '<winui-combo-box-item value="long">A much longer option</winui-combo-box-item>';
    wrap.append(combo);
    document.body.append(wrap);
    await combo.updateComplete;
  });
  const width = () =>
    page.evaluate(() =>
      Math.round(document.querySelector("#probe")!.getBoundingClientRect().width),
    );
  expect(await width()).toBe(0);
  await page.evaluate(() => {
    (document.querySelector("#wrap") as HTMLElement).style.display = "";
  });
  await page.waitForTimeout(200);
  // The Settings page builds its combos hidden; opening them should not be what sizes them.
  expect(await width()).toBeGreaterThan(150);
});

test("the selected combo box item shows the 3x16 pill and a 3px corner", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const combo = document.createElement("winui-combo-box") as HTMLElement & {
      id: string;
      selected: string;
      updateComplete: Promise<unknown>;
    };
    combo.id = "probe";
    combo.selected = "second";
    combo.innerHTML =
      '<winui-combo-box-item value="first">First</winui-combo-box-item><winui-combo-box-item value="second">Second</winui-combo-box-item>';
    document.body.append(combo);
    await combo.updateComplete;
  });
  await page.locator("#probe button").click();
  await page.waitForTimeout(300);
  const value = await page.evaluate(() => {
    const option = document.querySelector("#probe")!.shadowRoot!.querySelectorAll(".option")[1];
    const before = getComputedStyle(option, "::before");
    return {
      radius: getComputedStyle(option).borderRadius,
      pill: [before.width, before.height, before.borderRadius, before.backgroundColor],
      opacity: before.opacity,
      left: before.left,
    };
  });
  expect(value.radius).toBe("3px");
  expect(value.pill[0]).toBe("3px");
  expect(value.pill[1]).toBe("16px");
  expect(value.pill[2]).toBe("1.5px");
  expect(value.pill[3]).toBe("rgb(0, 103, 192)");
  expect(value.opacity).toBe("1");
  expect(value.left).toBe("1px");
});
