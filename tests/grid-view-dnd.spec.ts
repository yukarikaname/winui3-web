import { test, expect, type Page } from "@playwright/test";

async function open(page: Page) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=GridView");
  await page.waitForSelector(".sample-frame");
  await page.waitForTimeout(600);
}

function contentGrid(page: Page) {
  return page.locator('[data-x-name="ContentGridView"]');
}

function items(page: Page) {
  return contentGrid(page).locator("winui-list-view-item");
}

test("dragging an item onto another reorders the grid and reports both events", async ({
  page,
}) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const grid = document.createElement("winui-grid-view") as HTMLElement & {
      id: string;
      allowDrop: boolean;
      canDragItems: boolean;
      canReorderItems: boolean;
    };
    grid.id = "probe";
    grid.allowDrop = true;
    grid.canDragItems = true;
    grid.canReorderItems = true;
    grid.innerHTML =
      '<winui-list-view-item data-title="a">A</winui-list-view-item><winui-list-view-item data-title="b">B</winui-list-view-item><winui-list-view-item data-title="c">C</winui-list-view-item>';
    document.body.append(grid);
    await (grid as unknown as { updateComplete: Promise<void> }).updateComplete;
    const log = ((window as unknown as { __dnd?: string[] }).__dnd = []);
    grid.addEventListener("drag-items-starting", (event) =>
      log.push("starting:" + (event as CustomEvent).detail.items[0].dataset.title),
    );
    grid.addEventListener("drag-items-completed", (event) =>
      log.push("completed:" + (event as CustomEvent).detail.items[0].dataset.title),
    );
  });
  const order = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("#probe winui-list-view-item")].map(
        (item) => (item as HTMLElement).dataset.title,
      ),
    );
  expect(await order()).toEqual(["a", "b", "c"]);
  await page
    .locator("#probe winui-list-view-item")
    .first()
    .dragTo(page.locator("#probe winui-list-view-item").nth(2));
  await page.waitForTimeout(200);
  // The dragged item takes the target's place; the events name it.
  expect(await order()).toEqual(["b", "a", "c"]);
  expect(await page.evaluate(() => (window as unknown as { __dnd?: string[] }).__dnd)).toEqual([
    "starting:a",
    "completed:a",
  ]);
});

test("the page's drag checkboxes drive the grid's drag-and-drop state", async ({ page }) => {
  await open(page);
  const example = page
    .locator(".x-example")
    .filter({ has: contentGrid(page) })
    .first();
  for (const label of ["CanDragItems", "CanReorderItems", "AllowDrop"]) {
    await example.locator("winui-checkbox", { hasText: label }).click();
  }
  await expect(contentGrid(page)).toHaveAttribute("can-drag-items", "");
  await expect(contentGrid(page)).toHaveAttribute("can-reorder-items", "");
  await expect(contentGrid(page)).toHaveAttribute("allow-drop", "");
  await expect(items(page).first()).toHaveAttribute("draggable", "true");
});

test("StyledGrid's wrap grid follows the NumberBoxes", async ({ page }) => {
  await open(page);
  const grid = page.locator('[data-x-name="StyledGrid"]');
  const items = grid.locator("winui-list-view-item");
  await expect(items).toHaveCount(8);
  // ItemsWrapGrid with MaximumRowsOrColumns 3 and the ItemContainerStyle margin 5: the width
  // fits three 110px item boxes, and the caption bar stands 40px over each image.
  await expect(grid).toHaveCSS("width", "330px");
  await expect(items.first()).toHaveCSS("margin-top", "5px");
  await expect(items.first()).toHaveCSS("margin-left", "5px");
  await expect(grid.locator(".x-grid-overlay .bar").first()).toHaveCSS("height", "40px");

  // WrapItemCount rewrites MaximumRowsOrColumns; ColumnSpace rewrites the item margins.
  const wrapCount = page.locator('[data-x-name="WrapItemCount"] input');
  await wrapCount.fill("2");
  await wrapCount.press("Enter");
  await expect(grid).toHaveCSS("width", "220px");
  const columnSpace = page.locator('[data-x-name="ColumnSpace"] input');
  await columnSpace.fill("10");
  await columnSpace.press("Enter");
  await expect(grid).toHaveCSS("width", "240px");
  await expect(items.first()).toHaveCSS("margin-left", "10px");
  await expect(items.first()).toHaveCSS("margin-top", "5px");
});

test("the page's grids carry the eight published items and the options drive them", async ({
  page,
}) => {
  await open(page);
  // GetDataObjects() without the includeAllItems flag publishes the first eight objects.
  await expect(items(page)).toHaveCount(8);
  const basic = page.locator('[data-x-name="BasicGridView"] winui-list-view-item');
  await expect(basic).toHaveCount(8);
  await expect(basic.first().locator("img")).toHaveCSS("width", "190px");

  const example = page
    .locator(".x-example")
    .filter({ has: contentGrid(page) })
    .first();
  // The ItemTemplate radio swaps the grid's template for the radio's Tag.
  await example.locator("winui-radio-button[tag='ImageTextTemplate']").click();
  await expect(items(page).first().locator("img")).toHaveCSS("height", "100px");
  await expect(items(page).first()).toContainText("Views");
  await example.locator("winui-radio-button[tag='ImageTemplate']").click();
  await expect(items(page).first().locator("img")).toHaveCSS("height", "130px");

  // The ItemClick handler writes the output; the checkbox gates it.
  await items(page).nth(2).click();
  await expect(page.locator('[data-x-name="ClickOutput"]')).toHaveText("");
  await example.locator('[data-x-name="ItemClickCheckBox"]').click();
  await items(page).nth(2).click();
  await expect(page.locator('[data-x-name="ClickOutput"]')).toHaveText("You clicked Item 3.");
  await basic.first().click();
  await expect(page.locator('[data-x-name="ClickOutput0"]')).toHaveText("You clicked Item 1.");

  // FlowDirectionCheckBox_Click flips the grid's flow.
  await example.locator("winui-toggle-button").first().click();
  await expect(contentGrid(page)).toHaveAttribute("flow-direction", "right-to-left");
});
