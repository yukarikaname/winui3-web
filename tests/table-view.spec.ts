import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, props: Record<string, string> = {}, rows?: string) {
  await page.goto("/tests/fixture.html");
  await page.evaluate(
    ({ props, rows }) => {
      const table = document.createElement("winui-table-view") as any;
      table.id = "probe";
      for (const [name, value] of Object.entries(props)) table.setAttribute(name, value);
      table.innerHTML =
        rows ??
        "<winui-table-view-row><span>A</span><span>10</span></winui-table-view-row>" +
          "<winui-table-view-row><span>B</span><span>2</span></winui-table-view-row>" +
          "<winui-table-view-row><span>C</span><span>1</span></winui-table-view-row>";
      document.body.append(table);
    },
    { props, rows },
  );
  await page.evaluate(async () => await (document.querySelector("#probe") as any).updateComplete);
}

const firstCells = (page: Page) =>
  page.locator("#probe winui-table-view-row > span:first-child").allTextContents();

test("SelectionMode=None suppresses selection and Single selects one row", async ({ page }) => {
  await mount(page, { columns: "Name,Value", "selection-mode": "None" });
  await page.locator("#probe winui-table-view-row").first().click();
  await expect(page.locator("#probe winui-table-view-row[selected]")).toHaveCount(0);
  await page.locator("#probe").evaluate(async (el: any) => {
    el.selectionMode = "Single";
    await el.updateComplete;
  });
  await page.locator("#probe winui-table-view-row").nth(1).click();
  await expect(page.locator("#probe winui-table-view-row[selected]")).toHaveCount(1);
});

test("column invocation sorts ascending, descending, then restores source order", async ({
  page,
}) => {
  await mount(page, { columns: "Name,Value" });
  const valueHeader = page.locator("#probe .header button").nth(1);
  await valueHeader.click();
  expect(await firstCells(page)).toEqual(["C", "B", "A"]);
  await valueHeader.click();
  expect(await firstCells(page)).toEqual(["A", "B", "C"]);
  await valueHeader.click();
  expect(await firstCells(page)).toEqual(["A", "B", "C"]);
  // A/B/C happen to share letters with the original rows; check the numeric cell too.
  const values = await page
    .locator("#probe winui-table-view-row > span:nth-child(2)")
    .allTextContents();
  expect(values).toEqual(["10", "2", "1"]);
});

test("a resize handle changes the shared grid template", async ({ page }) => {
  await mount(page, { columns: "Name,Value" });
  const before = await page
    .locator("#probe")
    .evaluate((el) => getComputedStyle(el).getPropertyValue("--table-template"));
  const handle = await page.locator("#probe .resize").first().boundingBox();
  await page.mouse.move(handle!.x + 2, handle!.y + 10);
  await page.mouse.down();
  await page.mouse.move(handle!.x + 42, handle!.y + 10);
  await page.mouse.up();
  const after = await page
    .locator("#probe")
    .evaluate((el) => getComputedStyle(el).getPropertyValue("--table-template"));
  expect(after).not.toBe(before);
  expect(after).toContain("px");
});

test("GridLinesVisibility controls horizontal and vertical rules independently", async ({
  page,
}) => {
  await mount(page, { columns: "Name,Value", "grid-lines-visibility": "Vertical" });
  const row = page.locator("#probe winui-table-view-row").first();
  expect(await row.evaluate((el) => getComputedStyle(el).borderBottomWidth)).toBe("0px");
  expect(
    await row
      .locator("span")
      .first()
      .evaluate((el) => getComputedStyle(el).borderRightWidth),
  ).toBe("1px");
  await page.locator("#probe").evaluate(async (el: any) => {
    el.gridLinesVisibility = "All";
    await el.updateComplete;
  });
  expect(await row.evaluate((el) => getComputedStyle(el).borderBottomWidth)).toBe("1px");
});

test("Density selects the source row height and cell padding", async ({ page }) => {
  await mount(page, { columns: "Name", density: "Compact" });
  const row = page.locator("#probe winui-table-view-row").first();
  expect(await row.evaluate((el) => getComputedStyle(el).minHeight)).toBe("24px");
  expect(
    await row
      .locator("span")
      .first()
      .evaluate((el) => getComputedStyle(el).paddingTop),
  ).toBe("2px");
  await page.locator("#probe").evaluate(async (el: any) => {
    el.density = "Comfortable";
    await el.updateComplete;
  });
  expect(await row.evaluate((el) => getComputedStyle(el).minHeight)).toBe("40px");
  expect(
    await row
      .locator("span")
      .first()
      .evaluate((el) => getComputedStyle(el).paddingTop),
  ).toBe("10px");
});

test("RowBackground and AlternatingRowBackground reach alternating rows", async ({ page }) => {
  await mount(page, {
    columns: "Name",
    "row-background": "rgb(1, 2, 3)",
    "alternating-row-background": "rgb(4, 5, 6)",
  });
  const rows = page.locator("#probe winui-table-view-row");
  expect(await rows.nth(0).evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
    "rgb(1, 2, 3)",
  );
  expect(await rows.nth(1).evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(
    "rgb(4, 5, 6)",
  );
});

test("EmptyTemplate appears only while there are no rows", async ({ page }) => {
  await mount(page, { columns: "Name" }, "");
  await page.locator("#probe").evaluate(async (el: any) => {
    const empty = document.createElement("p");
    empty.textContent = "No items";
    el.emptyTemplate = empty;
    await el.updateComplete;
  });
  await expect(page.locator("#probe .empty")).toBeVisible();
  await expect(page.locator("#probe .empty")).toContainText("No items");
  await page.locator("#probe").evaluate(async (el: any) => {
    const row = document.createElement("winui-table-view-row");
    row.innerHTML = "<span>A</span>";
    el.append(row);
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
  await expect(page.locator("#probe .empty")).toBeHidden();
});

test("editable cells commit text and IsReadOnly suppresses the editor", async ({ page }) => {
  await mount(page, { columns: "Name,Value" });
  const cell = page.locator("#probe winui-table-view-row > span").first();
  await cell.dblclick();
  const editor = page.locator("#probe .cell-editor");
  await editor.fill("Changed");
  await editor.press("Enter");
  await expect(cell).toHaveText("Changed");

  await mount(page, { columns: "Name,Value", "is-read-only": "" });
  await page.locator("#probe winui-table-view-row > span").first().dblclick();
  await expect(page.locator("#probe .cell-editor")).toHaveCount(0);
});

test("ContextFlyout opens from a row", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const table = document.createElement("winui-table-view") as any;
    table.id = "probe";
    table.columns = "Name";
    table.innerHTML = "<winui-table-view-row><span>A</span></winui-table-view-row>";
    const flyout = document.createElement("winui-command-bar-flyout");
    table.contextFlyout = flyout;
    document.body.append(table);
    await table.updateComplete;
  });
  await page.locator("#probe winui-table-view-row").click({ button: "right" });
  await expect(page.locator("body > winui-command-bar-flyout")).toBeVisible();
});

test("the Gallery maps columns and interaction properties", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=TableView");
  const table = page.locator(".sample-frame winui-table-view").first();
  await expect(table.locator(".header")).toContainText("ID");
  await expect(table.locator(".header")).toContainText("Name");
  await expect(table).toHaveAttribute("can-user-sort-columns", "true");
  await expect(table).toHaveAttribute("is-read-only", "true");
  await expect(table).toHaveAttribute("selection-mode", "Single");
});
