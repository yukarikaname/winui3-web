import { test, expect, type Page } from "@playwright/test";

interface MountOptions {
  html?: string;
  props?: Record<string, string>;
  style?: string;
}

/** Mounts one control in the fixture page and waits for its items to be read. */
async function mount(page: Page, tag: string, options: MountOptions = {}) {
  await page.goto("/tests/fixture.html");
  await page.waitForFunction((name) => customElements.get(name) !== undefined, tag);
  await page.evaluate(
    ({ tag, html, props, style }) => {
      const el = document.createElement(tag);
      el.id = "probe";
      for (const [name, value] of Object.entries(props ?? {})) el.setAttribute(name, value);
      if (style) el.setAttribute("style", style);
      el.innerHTML = html ?? "";
      document.body.append(el);
    },
    { tag, html: options.html, props: options.props, style: options.style },
  );
  await page.evaluate(async () => {
    const el = document.querySelector("#probe") as HTMLElement & {
      updateComplete?: Promise<unknown>;
    };
    if (el.updateComplete) await el.updateComplete;
  });
  await page.waitForTimeout(60);
}

function tabs(headings: string[], extra = "") {
  return (
    headings
      .map(
        (heading) => `<winui-tab-view-item heading="${heading}">${heading}</winui-tab-view-item>`,
      )
      .join("") + extra
  );
}

function pivotItems(headings: string[]) {
  return headings
    .map((heading) => `<winui-pivot-item heading="${heading}">${heading}</winui-pivot-item>`)
    .join("");
}

test("tab view keeps the TabViewItem header metrics", async ({ page }) => {
  await mount(page, "winui-tab-view", { html: tabs(["One", "Two", "Three"]) });
  await expect(page.locator("#probe .tab")).toHaveCount(3);

  const metrics = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const found = [...host.shadowRoot.querySelectorAll<HTMLElement>(".tab")];
    const first = found[0];
    const label = first.querySelector(".label") as HTMLElement;
    const other = found[1].querySelector(".label") as HTMLElement;
    const strip = host.shadowRoot.querySelector(".strip") as HTMLElement;
    const close = first.querySelector(".close") as HTMLElement;
    const glyph = close.querySelector("svg") as SVGElement;
    const style = getComputedStyle(first);
    return {
      height: Math.round(first.getBoundingClientRect().height),
      minWidth: style.minWidth,
      maxWidth: style.maxWidth,
      padding: style.padding,
      radius: style.borderRadius,
      fontSize: getComputedStyle(label).fontSize,
      selectedWeight: getComputedStyle(label).fontWeight,
      otherWeight: getComputedStyle(other).fontWeight,
      stripTop: getComputedStyle(strip).paddingTop,
      closeWidth: Math.round(close.getBoundingClientRect().width),
      closeHeight: Math.round(close.getBoundingClientRect().height),
      closeMargin: getComputedStyle(close).marginLeft,
      glyphWidth: glyph.getBoundingClientRect().width,
      glyphHeight: glyph.getBoundingClientRect().height,
    };
  });

  expect(metrics.height).toBe(32);
  expect(metrics.minWidth).toBe("100px");
  expect(metrics.maxWidth).toBe("240px");
  expect(metrics.padding).toBe("3px 8px");
  /* OverlayCornerRadius 8 tops the TabContainer (TabViewItem style). */
  expect(metrics.radius).toBe("8px 8px 0px 0px");
  /* TabViewItemHeaderFontSize 12 and SemiBold only on the selected header. */
  expect(metrics.fontSize).toBe("12px");
  expect(metrics.selectedWeight).toBe("600");
  expect(metrics.otherWeight).toBe("400");
  /* TabViewHeaderPadding 0,8,0,0. */
  expect(metrics.stripTop).toBe("8px");
  /* TabViewItemHeaderCloseButtonWidth/Height 32x24, a 12px E711 glyph and a 4px lead. */
  expect(metrics.closeWidth).toBe(32);
  expect(metrics.closeHeight).toBe(24);
  expect(metrics.closeMargin).toBe("4px");
  expect(metrics.glyphWidth).toBe(12);
  expect(metrics.glyphHeight).toBe(12);
});

test("close buttons follow IsClosable and CloseButtonOverlayMode", async ({ page }) => {
  await mount(page, "winui-tab-view", {
    props: { "close-button-overlay-mode": "on-pointer-over" },
    html:
      '<winui-tab-view-item heading="One">One</winui-tab-view-item>' +
      '<winui-tab-view-item heading="Two" is-closable="false">Two</winui-tab-view-item>' +
      '<winui-tab-view-item heading="Three">Three</winui-tab-view-item>',
  });
  await expect(page.locator("#probe .tab")).toHaveCount(3);
  /* IsClosable="false" collapses the button entirely. */
  await expect(page.locator("#probe .tab").nth(1).locator(".close")).toHaveCount(0);
  await expect(page.locator("#probe .tab .close")).toHaveCount(2);

  const displays = () =>
    page.evaluate(() =>
      [
        ...(
          document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot }
        ).shadowRoot.querySelectorAll<HTMLElement>(".tab .close"),
      ].map((close) => getComputedStyle(close).display),
    );

  /* OnPointerOver shows the close button on the selected tab only. */
  expect(await displays()).toEqual(["grid", "none"]);
  await page.locator("#probe .tab").nth(2).hover();
  expect(await displays()).toEqual(["grid", "grid"]);

  /* Auto (and Always) show every closable tab's button. */
  await page.evaluate(() =>
    document.querySelector("#probe")!.setAttribute("close-button-overlay-mode", "auto"),
  );
  expect(await displays()).toEqual(["grid", "grid"]);
});

test("closing the selected tab selects the tab that takes its index", async ({ page }) => {
  await mount(page, "winui-tab-view", { html: tabs(["A", "B", "C"]) });
  await page.evaluate(() => {
    const view = document.querySelector("#probe") as HTMLElement;
    const closes: Array<{ index: number; heading: string }> = [];
    const selections: number[] = [];
    (window as unknown as { closes: typeof closes }).closes = closes;
    (window as unknown as { selections: typeof selections }).selections = selections;
    view.addEventListener("selection-change", (event) => {
      selections.push((event as CustomEvent<number>).detail);
    });
    view.addEventListener("tab-close-requested", (event) => {
      const { index, tab } = (event as CustomEvent<{ index: number; tab: HTMLElement }>).detail;
      closes.push({ index, heading: tab.getAttribute("heading") ?? "" });
      tab.remove();
    });
  });

  await page.locator("#probe .tab").nth(1).locator(".label").click();
  await expect(page.locator("#probe .tab").nth(1)).toHaveAttribute("aria-selected", "true");
  await page.locator("#probe .tab").nth(1).locator(".close").click();
  await expect(page.locator("#probe .tab")).toHaveCount(2);

  const afterMiddle = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const found = [...host.shadowRoot.querySelectorAll<HTMLElement>(".tab")];
    const items = [...host.querySelectorAll<HTMLElement>("winui-tab-view-item")];
    return {
      closes: (window as unknown as { closes: unknown[] }).closes,
      selections: (window as unknown as { selections: number[] }).selections,
      selected: found.map((tab) => tab.getAttribute("aria-selected")),
      hidden: items.map((item) => item.hidden),
      headings: items.map((item) => item.getAttribute("heading")),
    };
  });
  expect(afterMiddle.closes).toEqual([{ index: 1, heading: "B" }]);
  /* Selecting B and handing the selection to C both raise SelectionChanged. */
  expect(afterMiddle.selections).toEqual([1, 1]);
  expect(afterMiddle.headings).toEqual(["A", "C"]);
  /* TabView.cpp: the removed index now holds C, so C becomes selected. */
  expect(afterMiddle.selected).toEqual(["false", "true"]);
  expect(afterMiddle.hidden).toEqual([true, false]);

  /* Closing the last selected tab falls back to the previous one. */
  await page.locator("#probe .tab").nth(1).locator(".close").click();
  await expect(page.locator("#probe .tab")).toHaveCount(1);
  await expect(page.locator("#probe .tab").first()).toHaveAttribute("aria-selected", "true");
});

test("the add button keeps 32x24 and raises add-tab-button-click", async ({ page }) => {
  await mount(page, "winui-tab-view", {
    props: { "is-add-tab-button-visible": "false" },
    html: tabs(["A"]),
  });
  /* IsAddTabButtonVisible is true by default, so the attribute can switch it off. */
  await expect(page.locator("#probe .add")).toBeHidden();
  await page.evaluate(() =>
    document.querySelector("#probe")!.setAttribute("is-add-tab-button-visible", "true"),
  );
  await expect(page.locator("#probe .add")).toBeVisible();
  await page.evaluate(() => {
    const view = document.querySelector("#probe") as HTMLElement;
    view.addEventListener("add-tab-button-click", () => {
      const item = document.createElement("winui-tab-view-item");
      item.setAttribute("heading", "New");
      view.append(item);
    });
  });
  const button = page.locator("#probe .add-button");
  const size = await button.evaluate((el) => {
    const box = el.getBoundingClientRect();
    const glyph = el.querySelector("svg")!.getBoundingClientRect();
    return {
      width: Math.round(box.width),
      height: Math.round(box.height),
      glyph: Math.round(glyph.width),
      containerLeft: getComputedStyle(el.parentElement!).paddingLeft,
      containerBottom: getComputedStyle(el.parentElement!).paddingBottom,
    };
  });
  expect(size).toEqual({
    width: 32,
    height: 24,
    glyph: 12,
    containerLeft: "3px",
    containerBottom: "3px",
  });

  await button.click();
  await expect(page.locator("#probe .tab")).toHaveCount(2);
  await expect(page.locator("#probe .tab").nth(1)).toHaveText("New");
});

test("tab overflow shows the 32x24 scroll buttons and steps 50px", async ({ page }) => {
  await mount(page, "winui-tab-view", {
    style: "width: 320px",
    html: tabs(["One", "Two", "Three", "Four", "Five", "Six"]),
  });
  const previous = page.locator("#probe .scroll-container.previous .scroll-button");
  const next = page.locator("#probe .scroll-container.next .scroll-button");
  await expect(previous).toBeVisible();
  await expect(next).toBeVisible();
  await expect(previous).toBeDisabled();
  await expect(next).toBeEnabled();

  const geometry = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const left = host.shadowRoot.querySelector(".scroll-container.previous") as HTMLElement;
    const right = host.shadowRoot.querySelector(".scroll-container.next") as HTMLElement;
    const button = left.querySelector("button") as HTMLElement;
    const glyph = button.querySelector("svg") as SVGElement;
    return {
      width: Math.round(button.getBoundingClientRect().width),
      height: Math.round(button.getBoundingClientRect().height),
      glyph: Math.round(glyph.getBoundingClientRect().width),
      leftPadding: getComputedStyle(left).padding,
      rightPadding: getComputedStyle(right).padding,
    };
  });
  /* TabViewItemScrollButtonWidth/Height 32x24, an 8px chevron and the two container paddings. */
  expect(geometry).toEqual({
    width: 32,
    height: 24,
    glyph: 8,
    leftPadding: "0px 3px 3px 8px",
    rightPadding: "0px 8px 3px 3px",
  });

  await next.click();
  await page.waitForFunction(
    () =>
      (
        document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot }
      ).shadowRoot.querySelector(".tabs")!.scrollLeft === 50,
  );
  await expect(previous).toBeEnabled();
  await previous.click();
  await page.waitForFunction(
    () =>
      (
        document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot }
      ).shadowRoot.querySelector(".tabs")!.scrollLeft === 0,
  );
  await expect(previous).toBeDisabled();
});

test("pivot headers keep the source pipe and move with the keyboard", async ({ page }) => {
  await mount(page, "winui-pivot", { html: pivotItems(["All", "Unread", "Flagged", "Urgent"]) });
  await expect(page.locator("#probe .header")).toHaveCount(4);

  const metrics = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const headers = [...host.shadowRoot.querySelectorAll<HTMLElement>(".header")];
    const pipe = getComputedStyle(headers[0], "::after");
    const first = getComputedStyle(headers[0]);
    const item = host.querySelector("winui-pivot-item") as HTMLElement;
    return {
      height: Math.round(headers[0].getBoundingClientRect().height),
      fontSize: first.fontSize,
      fontWeight: first.fontWeight,
      padding: first.padding,
      pipeLeft: pipe.left,
      pipeRight: pipe.right,
      pipeHeight: pipe.height,
      pipeBottom: pipe.bottom,
      pipeRadius: pipe.borderTopLeftRadius,
      pipeOpacity: pipe.opacity,
      itemMargin: getComputedStyle(item).margin,
    };
  });
  expect(metrics.height).toBe(48);
  expect(metrics.fontSize).toBe("24px");
  /* PivotHeaderItemThemeFontWeight SemiLight. */
  expect(metrics.fontWeight).toBe("350");
  expect(metrics.padding).toBe("0px 12px");
  /* The pipe lives inside the 12px header padding; 3px tall, 2px up, radius 1.5. */
  expect(metrics.pipeLeft).toBe("12px");
  expect(metrics.pipeRight).toBe("12px");
  expect(metrics.pipeHeight).toBe("3px");
  expect(metrics.pipeBottom).toBe("2px");
  expect(metrics.pipeRadius).toBe("1.5px");
  expect(metrics.pipeOpacity).toBe("1");
  /* PivotItemMargin 12,0,12,0. */
  expect(metrics.itemMargin).toBe("0px 12px");

  const headers = page.locator("#probe .header");
  await headers.first().focus();
  await page.keyboard.press("ArrowLeft");
  await expect(headers.nth(3)).toHaveAttribute("aria-selected", "true");
  await expect(headers.nth(3)).toBeFocused();

  /* Right from the last header wraps to the first. */
  await page.keyboard.press("ArrowRight");
  await expect(headers.first()).toHaveAttribute("aria-selected", "true");

  await page.keyboard.press("End");
  await expect(headers.nth(3)).toHaveAttribute("aria-selected", "true");
  const visibility = await page.evaluate(() =>
    [...document.querySelectorAll("#probe winui-pivot-item")].map((item) => item.hidden),
  );
  expect(visibility).toEqual([true, true, true, false]);

  await page.keyboard.press("Home");
  await expect(headers.first()).toHaveAttribute("aria-selected", "true");
});
