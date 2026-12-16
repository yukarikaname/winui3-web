import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const expected = JSON.parse(
  fs.readFileSync(fileURLToPath(new URL("./expected.json", import.meta.url)), "utf8"),
) as Record<string, number | number[]>;

/** Mounts a component in the fixture page and returns nothing; the DOM is the subject. */
async function mount(page: Page, tag: string, props: Record<string, string> = {}, text = "") {
  await page.evaluate(
    ({ tag, props, text }) => {
      const existing = document.querySelector("#probe");
      if (existing) existing.remove();
      const el = document.createElement(tag);
      el.id = "probe";
      for (const [name, value] of Object.entries(props)) el.setAttribute(name, value);
      if (text) el.textContent = text;
      document.body.append(el);
    },
    { tag, props, text },
  );
  await page.waitForFunction(() => {
    const el = document.querySelector("#probe") as
      (HTMLElement & { updateComplete?: Promise<unknown> }) | null;
    return !!el && (!el.updateComplete || (el.shadowRoot?.childElementCount ?? 0) >= 0);
  });
  await page.evaluate(async () => {
    const el = document.querySelector("#probe") as HTMLElement & {
      updateComplete?: Promise<unknown>;
    };
    if (el.updateComplete) await el.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
  });
}

/** Reads a computed style off the host or a selector inside its shadow root. */
async function style(page: Page, selector: string | null, prop: string, index = 0) {
  if (selector) {
    const deadline = Date.now() + 2000;
    while (Date.now() < deadline) {
      const found = await page.evaluate((query) => {
        const host = document.querySelector("#probe") as HTMLElement;
        const seen: Element[] = [];
        const collect = (root: ParentNode) => {
          seen.push(...root.querySelectorAll(query));
          for (const el of root.querySelectorAll("*")) {
            const shadow = (el as HTMLElement).shadowRoot;
            if (shadow) collect(shadow);
          }
        };
        if (host.shadowRoot) collect(host.shadowRoot);
        collect(host);
        return seen.length;
      }, selector);
      if (found > index) break;
      await page.waitForTimeout(20);
    }
  }
  return page.evaluate(
    ({ selector, prop, index }) => {
      const host = document.querySelector("#probe") as HTMLElement;
      const nodes: Element[] = [];
      const collect = (root: ParentNode) => {
        nodes.push(...root.querySelectorAll(selector as string));
        for (const el of root.querySelectorAll("*")) {
          const shadow = (el as HTMLElement).shadowRoot;
          if (shadow) collect(shadow);
        }
      };
      if (selector) {
        // The component's own markup lives in its shadow root; its children may be components
        // with shadow roots of their own, so both trees are walked.
        if (host.shadowRoot) collect(host.shadowRoot);
        collect(host);
      } else {
        nodes.push(host);
      }
      const el = nodes[index] as HTMLElement | undefined;
      return el ? getComputedStyle(el).getPropertyValue(prop) : null;
    },
    { selector, prop, index },
  );
}

/** XAML writes a Thickness as left,top,right,bottom; CSS wants top,right,bottom,left. */
function padding(value: unknown): number[] {
  const parts = value as number[];
  const [left, top, right, bottom] =
    parts.length === 1
      ? [parts[0], parts[0], parts[0], parts[0]]
      : parts.length === 2
        ? [parts[0], parts[1], parts[0], parts[1]]
        : [parts[0], parts[1], parts[2], parts[3]];
  return [top, right, bottom, left];
}

/** The same four sides as computed pixels, so a shorthand need not be serialised. */
async function paddingOf(page: Page, selector: string | null) {
  const out: number[] = [];
  for (const side of ["top", "right", "bottom", "left"]) {
    const value = await style(page, selector, "padding-" + side);
    out.push(Number.parseFloat(value ?? "NaN"));
  }
  return out;
}

test.beforeEach(async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.waitForFunction(() => customElements.get("winui-button") !== undefined);
});

test("button keeps ButtonPadding and the 32px height", async ({ page }) => {
  await mount(page, "winui-button", {}, "Button");
  expect(await paddingOf(page, null)).toEqual(padding(expected.buttonPadding));
  expect(await style(page, null, "min-height")).toBe("32px");
  expect(await style(page, null, "border-radius")).toBe("4px");
  expect(await style(page, null, "transition-duration")).toContain("0.083s");
});

test("combo box item clips its label", async ({ page }) => {
  await mount(page, "winui-combo-box", {}, "");
  await style(page, ".root", "display");
  await page.evaluate(() => {
    const combo = document.querySelector("#probe") as HTMLElement;
    for (const label of ["One", "Two"]) {
      const item = document.createElement("winui-combo-box-item");
      item.textContent = label;
      combo.append(item);
    }
    (combo.shadowRoot?.querySelector(".root") as HTMLElement | null)?.click();
  });
  await page.waitForTimeout(120);
  expect(await paddingOf(page, ".option")).toEqual(padding(expected.comboItemPadding));
  expect(await style(page, ".option", "margin")).toBe("2px 5px");
  expect(await style(page, ".option", "white-space")).toBe("nowrap");
  expect(await style(page, ".option", "min-height")).toBe("32px");
});

test("menu flyout item uses MenuFlyoutItemThemePadding", async ({ page }) => {
  await mount(page, "winui-menu-flyout-item", {}, "Copy");
  expect(await paddingOf(page, "button")).toEqual(padding(expected.menuItemPadding));
  expect(await style(page, "button", "margin")).toBe("2px 4px");

  await mount(page, "winui-menu-flyout", { hidden: "false" });
  expect(await paddingOf(page, null)).toEqual([2, 0, 2, 0]);
  expect(await style(page, null, "border-radius")).toBe("8px");
});

test("flyout presenter matches FlyoutPresenter", async ({ page }) => {
  await mount(page, "winui-flyout", {}, "Content");
  expect(await paddingOf(page, null)).toEqual(padding(expected.flyoutPadding));
  expect(await style(page, null, "min-width")).toBe(expected.flyoutMinWidth + "px");
  expect(await style(page, null, "max-width")).toBe(expected.flyoutMaxWidth + "px");
  expect(await style(page, null, "min-height")).toBe(expected.flyoutMinHeight + "px");
});

test("tooltip uses ToolTipBorderPadding and its 12px text", async ({ page }) => {
  await mount(page, "winui-tooltip", { text: "Copy" }, "x");
  expect(await paddingOf(page, ".tip")).toEqual(padding(expected.tooltipPadding));
  expect(await style(page, ".tip", "max-width")).toBe(expected.tooltipMaxWidth + "px");
  expect(await style(page, ".tip", "font-size")).toBe(expected.tooltipFontSize + "px");
});

test("toggle switch keeps its track, knob and slide", async ({ page }) => {
  await mount(page, "winui-toggle-switch");
  expect(await style(page, null, "min-width")).toBe(expected.toggleMinWidth + "px");
  expect(await style(page, ".track", "width")).toBe("40px");
  expect(await style(page, ".track", "height")).toBe("20px");
  expect(await style(page, ".knob", "width")).toBe("12px");
  expect(await style(page, ".knobs", "transition-duration")).toContain("0.25s");
  await page.evaluate(() =>
    (document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot }).shadowRoot
      .querySelector("button")
      ?.dispatchEvent(new MouseEvent("click", { bubbles: true })),
  );
  await page.waitForTimeout(350);
  expect(await style(page, ".knobs", "transform")).toContain("20");
});

test("list and table rows keep their heights", async ({ page }) => {
  await mount(page, "winui-list-view-item", {}, "Row");
  expect(await style(page, null, "min-height")).toBe(expected.listItemMinHeight + "px");
  expect(await style(page, null, "padding")).toBe("0px 12px 0px 16px");
  expect(await style(page, null, "border-radius")).toBe("4px");

  await mount(page, "winui-table-view-row");
  await page.evaluate(() => {
    const row = document.querySelector("#probe") as HTMLElement;
    for (const cell of ["one", "two"]) {
      const span = document.createElement("span");
      span.textContent = cell;
      row.append(span);
    }
  });
  expect(await style(page, null, "min-height")).toBe(expected.tableRowMinHeight + "px");
  expect(await paddingOf(page, "span")).toEqual(padding(expected.tableCellPadding));
});

test("tab view keeps TabViewItem metrics", async ({ page }) => {
  await mount(page, "winui-tab-view");
  await page.evaluate(() => {
    const tabs = document.querySelector("#probe") as HTMLElement;
    for (const heading of ["One", "Two"]) {
      const item = document.createElement("winui-tab-view-item");
      item.setAttribute("heading", heading);
      tabs.append(item);
    }
  });
  await page.waitForTimeout(80);
  expect(await style(page, ".tab", "min-width")).toBe(expected.tabMinWidth + "px");
  expect(await style(page, ".tab", "max-width")).toBe(expected.tabMaxWidth + "px");
  expect(await style(page, ".tab", "min-height")).toBe(expected.tabMinHeight + "px");
  expect(await paddingOf(page, ".tab")).toEqual([3, 8, 3, 8]);
});

test("menu bar and its items", async ({ page }) => {
  await mount(page, "winui-menu-bar");
  expect(await style(page, null, "min-height")).toBe(expected.menuBarHeight + "px");
  await mount(page, "winui-menu-bar-item", {}, "File");
  expect(await style(page, "button", "margin")).toBe("4px");
  expect(await style(page, "button", "padding")).toBe("5px 8px 6px");
});

test("expander, info bar, dialog, tip, pickers, slider, pips and person keep their source sizes", async ({
  page,
}) => {
  await mount(page, "winui-expander", { heading: "E" });
  expect(await style(page, ".header", "min-height")).toBe(expected.expanderMinHeight + "px");
  expect(await paddingOf(page, ".header")).toEqual([0, 0, 0, 16]);
  expect(await paddingOf(page, ".content")).toEqual(padding(expected.expanderContentPadding));

  await mount(page, "winui-info-bar", { "is-open": "", heading: "H", message: "M" });
  expect(await style(page, ".root", "min-height")).toBe(expected.infoBarMinHeight + "px");
  expect(await paddingOf(page, ".root")).toEqual([0, 0, 0, 16]);
  expect(await style(page, ".icon", "margin")).toBe("16px 14px 16px 0px");
  expect(await style(page, ".close", "width")).toBe(expected.infoBarCloseSize + "px");

  await mount(page, "winui-content-dialog", { heading: "D" });
  expect(await style(page, ".surface", "min-width")).toBe(expected.dialogMinWidth + "px");
  expect(await style(page, ".surface", "max-width")).toBe(expected.dialogMaxWidth + "px");
  expect(await paddingOf(page, ".surface")).toEqual(padding(expected.dialogPadding));
  expect(await style(page, ".actions", "gap")).toBe(expected.dialogButtonSpacing + "px");

  await mount(page, "winui-teaching-tip", { "is-open": "", heading: "T" });
  expect(await style(page, null, "min-width")).toBe(expected.tipMinWidth + "px");
  expect(await style(page, null, "max-width")).toBe(expected.tipMaxWidth + "px");
  expect(await style(page, null, "min-height")).toBe(expected.tipMinHeight + "px");
  expect(await style(page, null, "max-height")).toBe(expected.tipMaxHeight + "px");

  await mount(page, "winui-date-picker");
  expect(await style(page, null, "min-width")).toBe(expected.datePickerMinWidth + "px");
  expect(await style(page, null, "max-width")).toBe(expected.datePickerMaxWidth + "px");

  await mount(page, "winui-time-picker");
  expect(await style(page, null, "min-width")).toBe(expected.timePickerMinWidth + "px");

  await mount(page, "winui-color-picker");
  expect(await style(page, null, "min-width")).toBe(expected.colorPickerMinWidth + "px");
  expect(await style(page, null, "max-width")).toBe(expected.colorPickerMaxWidth + "px");
  expect(await style(page, ".slider", "height")).toBe("12px");
  expect(await style(page, ".thumb", "width")).toBe(expected.colorThumb + "px");

  await mount(page, "winui-slider");
  expect(await style(page, null, "height")).toBe(expected.sliderHeight + "px");
  expect(await style(page, ".track", "height")).toBe(expected.sliderTrackHeight + "px");
  expect(await style(page, ".thumb", "width")).toBe(expected.sliderThumb + "px");
  expect(await style(page, ".dot", "width")).toBe(expected.sliderInnerThumb + "px");

  await mount(page, "winui-person-picture", { initials: "YK" });
  expect(await style(page, null, "width")).toBe("96px");
  expect(await style(page, ".initials", "font-size")).toBe("40px");

  await mount(page, "winui-progress-bar");
  expect(await style(page, null, "height")).toBe("3px");
  expect(await style(page, ".track", "height")).toBe("1px");
});

test("navigation view and title bar", async ({ page }) => {
  await mount(page, "winui-navigation-view");
  await page.evaluate(async () => {
    const nav = document.querySelector("#probe") as any;
    nav.open = false;
    await nav.updateComplete;
    await Promise.all(nav.getAnimations().map((animation) => animation.finished.catch(() => null)));
  });
  expect(await style(page, null, "width")).toBe(expected.navCompactPane + "px");

  await mount(page, "winui-navigation-item", { value: "home" }, "Home");
  expect(await style(page, "button", "width")).toBe("40px");
  expect(await style(page, "button", "height")).toBe("36px");
  expect(await style(page, "button", "margin")).toBe("2px 4px");

  await mount(page, "winui-title-bar", { heading: "WinUI Gallery" });
  expect(await style(page, null, "height")).toBe(expected.titleBarExpanded + "px");
});

test("breadcrumbs and pivot keep their source metrics", async ({ page }) => {
  await mount(page, "winui-breadcrumb-bar-item", {}, "Home");
  expect(await style(page, ".chevron", "font-size")).toBe(expected.breadcrumbChevronSize + "px");
  expect(await paddingOf(page, ".chevron")).toEqual(padding(expected.breadcrumbChevronPadding));

  await mount(page, "winui-pivot");
  await page.evaluate(() => {
    const pivot = document.querySelector("#probe") as HTMLElement;
    for (const heading of ["A", "B"]) {
      const item = document.createElement("winui-pivot-item");
      item.setAttribute("heading", heading);
      pivot.append(item);
    }
  });
  await page.waitForTimeout(80);
  expect(await style(page, ".headers", "height")).toBe("48px");
  expect(await style(page, ".header", "font-size")).toBe(expected.pivotHeaderHeight + "px");
  expect(await paddingOf(page, ".header")).toEqual([0, 12, 0, 12]);
});
