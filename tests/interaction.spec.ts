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

test("list view selects with click and arrows", async ({ page }) => {
  await mount(
    page,
    "winui-list-view",
    { "selection-mode": "single" },
    "<winui-list-view-item>A</winui-list-view-item><winui-list-view-item>B</winui-list-view-item><winui-list-view-item>C</winui-list-view-item>",
  );
  const items = page.locator("winui-list-view-item");
  await items.first().focus();
  await page.keyboard.press("ArrowDown");
  await expect(items.nth(1)).toHaveAttribute("selected", "");
  await expect(items.nth(1)).toBeFocused();
  await expect(items.nth(0)).not.toHaveAttribute("selected", "");

  await mount(
    page,
    "winui-list-view",
    { "selection-mode": "multiple" },
    "<winui-list-view-item>A</winui-list-view-item><winui-list-view-item>B</winui-list-view-item><winui-list-view-item>C</winui-list-view-item>",
  );
  await page.locator("winui-list-view-item").first().click();
  await page.locator("winui-list-view-item").nth(1).click();
  await expect(page.locator("winui-list-view-item").nth(0)).toHaveAttribute("selected", "");
  await expect(page.locator("winui-list-view-item").nth(1)).toHaveAttribute("selected", "");

  await page.locator("winui-list-view-item").first().focus();
  await page.keyboard.press("Control+a");
  await expect(page.locator("winui-list-view-item").nth(2)).toHaveAttribute("selected", "");
});

test("list view extended mode selects a shift range", async ({ page }) => {
  await mount(
    page,
    "winui-list-view",
    { "selection-mode": "extended" },
    "<winui-list-view-item>A</winui-list-view-item><winui-list-view-item>B</winui-list-view-item><winui-list-view-item>C</winui-list-view-item>",
  );
  await page.locator("winui-list-view-item").first().click();
  await page
    .locator("winui-list-view-item")
    .nth(2)
    .click({ modifiers: ["Shift"] });
  for (let index = 0; index < 3; index += 1) {
    await expect(page.locator("winui-list-view-item").nth(index)).toHaveAttribute("selected", "");
  }
});

test("grid view moves focus by cell with the arrow keys", async ({ page }) => {
  await mount(
    page,
    "winui-grid-view",
    { "selection-mode": "single" },
    "<winui-list-view-item>A</winui-list-view-item><winui-list-view-item>B</winui-list-view-item><winui-list-view-item>C</winui-list-view-item>",
  );
  const items = page.locator("winui-list-view-item");
  await items.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(items.nth(1)).toBeFocused();
  await expect(items.nth(1)).toHaveAttribute("selected", "");
});

test("slider responds to the keyboard and updates its aria value", async ({ page }) => {
  await mount(page, "winui-slider", { value: "5", min: "0", max: "10", step: "1" });
  const root = page.locator("#probe .root");
  await root.focus();
  await page.keyboard.press("ArrowRight");
  await expect(root).toHaveAttribute("aria-valuenow", "6");
  await page.keyboard.press("Home");
  await expect(root).toHaveAttribute("aria-valuenow", "0");
  await page.keyboard.press("End");
  await expect(root).toHaveAttribute("aria-valuenow", "10");
});

test("combo box opens and selects from the keyboard", async ({ page }) => {
  await mount(
    page,
    "winui-combo-box",
    { placeholder: "Pick" },
    '<winui-combo-box-item value="a">A</winui-combo-box-item><winui-combo-box-item value="b">B</winui-combo-box-item>',
  );
  const button = page.locator("#probe button.root");
  await button.focus();
  await page.keyboard.press("ArrowDown");
  await expect(button).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(page.locator("winui-combo-box")).toHaveAttribute("selected", "b");
  await expect(page.locator("#probe button.root")).toHaveAttribute("aria-expanded", "false");
});

test("tab view moves selection with the arrow keys", async ({ page }) => {
  await mount(
    page,
    "winui-tab-view",
    {},
    '<winui-tab-view-item heading="A">A</winui-tab-view-item><winui-tab-view-item heading="B">B</winui-tab-view-item>',
  );
  const tabs = page.locator("#probe .tab");
  await tabs.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.nth(1)).toHaveAttribute("aria-selected", "true");
  await expect(tabs.nth(1)).toBeFocused();
});

test("tree view walks, expands and collapses with the keyboard", async ({ page }) => {
  await mount(
    page,
    "winui-tree-view",
    {},
    '<winui-tree-view-item id="root" expandable>Root<winui-tree-view-item slot="children" id="child">Child</winui-tree-view-item></winui-tree-view-item><winui-tree-view-item id="second">Second</winui-tree-view-item>',
  );
  await page.locator("#root").focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#root")).toHaveAttribute("expanded", "");
  await page.keyboard.press("ArrowDown");
  await expect(page.locator("#child")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#root")).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator("#root")).not.toHaveAttribute("expanded", "");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press(" ");
  await expect(page.locator("#second")).toHaveAttribute("selected", "");
});

test("menu bar walks the bar and opens with the keyboard", async ({ page }) => {
  await mount(
    page,
    "winui-menu-bar",
    {},
    '<winui-menu-bar-item id="file"><span slot="label">File</span><winui-menu-flyout><winui-menu-flyout-item>New</winui-menu-flyout-item></winui-menu-flyout></winui-menu-bar-item><winui-menu-bar-item id="edit"><span slot="label">Edit</span><winui-menu-flyout><winui-menu-flyout-item>Undo</winui-menu-flyout-item></winui-menu-flyout></winui-menu-bar-item>',
  );
  const file = page.locator("#file button[part=button]");
  const edit = page.locator("#edit button[part=button]");
  await file.focus();
  await page.keyboard.press("ArrowRight");
  await expect(edit).toBeFocused();
  await page.keyboard.press("Home");
  await expect(file).toBeFocused();
  await page.keyboard.press("ArrowDown");
  expect(await page.evaluate(() => document.querySelector("#file")!.hasAttribute("open"))).toBe(
    true,
  );
  await expect(page.locator("winui-menu-flyout-item button").first()).toBeFocused();
  await page.keyboard.press("Escape");
  expect(await page.evaluate(() => document.querySelector("#file")!.hasAttribute("open"))).toBe(
    false,
  );
  await expect(file).toBeFocused();
});

test("navigation view walks the pane with arrows", async ({ page }) => {
  await mount(
    page,
    "winui-navigation-view",
    { "is-settings-visible": "false" },
    '<winui-navigation-item value="a">A</winui-navigation-item><winui-navigation-item value="b">B</winui-navigation-item><winui-navigation-item value="c">C</winui-navigation-item>',
  );
  const buttons = page.locator("winui-navigation-item button");
  await buttons.nth(0).focus();
  await page.keyboard.press("ArrowDown");
  await expect(buttons.nth(1)).toBeFocused();
  await page.keyboard.press("End");
  await expect(buttons.nth(2)).toBeFocused();
});

test("table view moves and selects rows with the keyboard", async ({ page }) => {
  await mount(
    page,
    "winui-table-view",
    { columns: "Name,Value" },
    "<winui-table-view-row><span>A</span><span>1</span></winui-table-view-row><winui-table-view-row><span>B</span><span>2</span></winui-table-view-row>",
  );
  const rows = page.locator("winui-table-view-row");
  await rows.nth(0).focus();
  await page.keyboard.press("ArrowDown");
  await expect(rows.nth(1)).toBeFocused();
  await page.keyboard.press(" ");
  await expect(rows.nth(1)).toHaveAttribute("aria-selected", "true");
});
