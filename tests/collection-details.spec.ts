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
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
  });
}

type Box = {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
};

async function boxes(page: Page, selector: string): Promise<Box[]> {
  return page.evaluate(
    (selector) =>
      [...document.querySelectorAll(selector)].map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          left: rect.left,
          top: rect.top,
          right: rect.right,
          bottom: rect.bottom,
          width: rect.width,
          height: rect.height,
        };
      }),
    selector,
  );
}

const numbers = (value: string) => (value.match(/[\d.]+/g) ?? []).map(Number);
const rows = "winui-list-view-item";

test("extended: Ctrl moves the focus without moving the selection", async ({ page }) => {
  await mount(
    page,
    "winui-list-view",
    { "selection-mode": "extended" },
    `<${rows}>A</${rows}><${rows}>B</${rows}><${rows}>C</${rows}>`,
  );
  const items = page.locator(rows);
  await items.nth(0).click();
  await expect(items.nth(0)).toHaveAttribute("selected", "");

  await page.keyboard.press("Control+ArrowDown");
  await expect(items.nth(1)).toBeFocused();
  await expect(items.nth(0)).toHaveAttribute("selected", "");
  await expect(items.nth(1)).not.toHaveAttribute("selected", "");

  // ListViewBase keeps the old selection when Shift and Ctrl are held together.
  await page.keyboard.press("Control+Shift+ArrowDown");
  await expect(items.nth(2)).toBeFocused();
  await expect(items.nth(0)).toHaveAttribute("selected", "");
  await expect(items.nth(2)).toHaveAttribute("selected", "");
});

test("multiple: Shift extends from the anchor and deselects a range from an unselected one", async ({
  page,
}) => {
  await mount(
    page,
    "winui-list-view",
    { "selection-mode": "multiple" },
    `<${rows}>A</${rows}><${rows}>B</${rows}><${rows}>C</${rows}>`,
  );
  const items = page.locator(rows);
  await items.nth(0).click();
  await items.nth(2).click({ modifiers: ["Shift"] });
  for (let index = 0; index < 3; index += 1) {
    await expect(items.nth(index)).toHaveAttribute("selected", "");
  }

  // The anchor is still row 0; toggling it off and Shift-clicking row 2 removes the range.
  await items.nth(0).click();
  await expect(items.nth(0)).not.toHaveAttribute("selected", "");
  await items.nth(2).click({ modifiers: ["Shift"] });
  for (let index = 0; index < 3; index += 1) {
    await expect(items.nth(index)).not.toHaveAttribute("selected", "");
  }
});

test("Ctrl+A selects all, then clears the selection", async ({ page }) => {
  await mount(
    page,
    "winui-list-view",
    { "selection-mode": "multiple" },
    `<${rows}>A</${rows}><${rows}>B</${rows}><${rows}>C</${rows}>`,
  );
  const list = page.locator("winui-list-view");
  const items = page.locator(rows);
  await items.nth(0).focus();
  await page.keyboard.press("Control+a");
  for (let index = 0; index < 3; index += 1) {
    await expect(items.nth(index)).toHaveAttribute("selected", "");
  }
  await page.keyboard.press("Control+a");
  for (let index = 0; index < 3; index += 1) {
    await expect(items.nth(index)).toHaveAttribute("aria-selected", "false");
  }
  expect(await list.evaluate((el: HTMLElement & { selected: number }) => el.selected)).toBe(-1);

  await mount(
    page,
    "winui-grid-view",
    { "selection-mode": "extended" },
    `<${rows}>A</${rows}><${rows}>B</${rows}><${rows}>C</${rows}>`,
  );
  await page.locator(rows).nth(0).focus();
  await page.keyboard.press("Control+a");
  await expect(page.locator(rows).nth(2)).toHaveAttribute("selected", "");
  await page.keyboard.press("Control+a");
  await expect(page.locator(rows).nth(2)).not.toHaveAttribute("selected", "");
});

test("single: the secondary click toggles the row and keeps one row selected", async ({ page }) => {
  await mount(
    page,
    "winui-list-view",
    { "selection-mode": "single" },
    `<${rows}>A</${rows}><${rows}>B</${rows}>`,
  );
  const list = page.locator("winui-list-view");
  const items = page.locator(rows);
  await items.nth(0).click();
  // Control+click is a secondary click on macOS, so the toggle gesture is Meta there.
  await items.nth(0).click({ modifiers: ["Meta"] });
  await expect(items.nth(0)).toHaveAttribute("aria-selected", "false");
  expect(await list.evaluate((el: HTMLElement & { selected: number }) => el.selected)).toBe(-1);

  await items.nth(1).click({ modifiers: ["Meta"] });
  await expect(items.nth(1)).toHaveAttribute("selected", "");
  await expect(items.nth(0)).not.toHaveAttribute("selected", "");
});

test("grid view items keep their own width and the source 4px gap", async ({ page }) => {
  await mount(
    page,
    "winui-grid-view",
    {},
    `<${rows}>A</${rows}><${rows}>A much longer label</${rows}>`,
  );
  const [short, long] = await boxes(page, rows);
  expect(long.width).toBeGreaterThan(short.width);
  expect(short.width).toBeLessThan(300);
  expect(long.top).toBeCloseTo(short.top, 0);
  expect(long.left - short.right).toBeCloseTo(4, 0);
});

test("table view headers are normal weight and the selected row gets the inset outline", async ({
  page,
}) => {
  await mount(
    page,
    "winui-table-view",
    { columns: "Name,Value" },
    `<winui-table-view-row><span>A</span><span>1</span></winui-table-view-row>
     <winui-table-view-row><span>B</span><span>2</span></winui-table-view-row>`,
  );
  const header = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const span = host.shadowRoot.querySelector(".header span")!;
    const style = getComputedStyle(span);
    return { weight: style.fontWeight, size: style.fontSize };
  });
  expect(header).toEqual({ weight: "400", size: "14px" });

  const row = page.locator("winui-table-view-row").nth(0);
  await row.hover();
  const hover = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const element = host.querySelector("winui-table-view-row")!;
    const fill = getComputedStyle(element, "::before");
    return {
      background: fill.backgroundColor,
      border: fill.borderTopWidth,
      top: fill.top,
      left: fill.left,
      radius: fill.borderTopLeftRadius,
      host: getComputedStyle(element).backgroundColor,
    };
  });
  expect(numbers(hover.background)).toEqual(
    numbers(
      await page.evaluate(() =>
        getComputedStyle(document.documentElement)
          .getPropertyValue("--winui-subtle-fill-secondary")
          .trim(),
      ),
    ),
  );
  expect(hover.border).toBe("0px");
  expect(hover.top).toBe("2px");
  expect(hover.left).toBe("3px");
  expect(hover.radius).toBe("4px");
  expect(numbers(hover.host)).toEqual([0, 0, 0, 0]);

  await row.click();
  await page.mouse.move(0, 0);
  const selected = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const element = host.querySelector("winui-table-view-row")!;
    const outline = getComputedStyle(element, "::before");
    return { border: outline.borderTopWidth, color: outline.borderTopColor };
  });
  const accent = await page.evaluate(() =>
    getComputedStyle(document.documentElement).getPropertyValue("--winui-accent").trim(),
  );
  expect(selected.border).toBe("1px");
  expect(numbers(selected.color)).toEqual(numbers(accent).slice(0, 3));
});

test("items view stacks its rows flush", async ({ page }) => {
  await mount(page, "winui-items-view", {}, `<${rows}>A</${rows}><${rows}>B</${rows}>`);
  const [first, second] = await boxes(page, rows);
  expect(second.top - first.bottom).toBeCloseTo(0, 0);
});
