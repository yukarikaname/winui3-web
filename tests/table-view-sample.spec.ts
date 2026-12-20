import { test, expect } from "@playwright/test";

test("the TableView page fills its flat tables and they behave", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=TableView");
  const basic = page.locator('[data-x-name="BasicTable"]');
  const rows = basic.locator("winui-table-view-row");
  // CreateItems() publishes five items; the columns bind Id, Name, Category and Value.
  await expect(rows).toHaveCount(5);
  await expect(rows.first().locator("span")).toHaveText(["1", "Item 1", "Alpha", "25"]);
  await expect(page.locator('[data-x-name="PresentationTable"] winui-table-view-row')).toHaveCount(
    1000,
  );

  // The headers sort, and rows select.
  await basic.locator(".header button").nth(3).click();
  await expect
    .poll(() =>
      basic.evaluate((table) =>
        [...table.querySelectorAll("winui-table-view-row")].map(
          (row) => (row as HTMLElement).children[3]?.textContent,
        ),
      ),
    )
    .toEqual(["10", "25", "50", "80", "100"]);
  await rows.nth(1).click();
  await expect(basic.locator("winui-table-view-row[selected]")).toHaveCount(1);
});

test("LiveDataTable fills its rows and the one-second timer moves them", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=TableView");
  const live = page.locator('[data-x-name="LiveDataTable"] winui-table-view-row');
  await expect(live).toHaveCount(9);
  await expect(live.first()).toHaveText("Alpha72–");
  // The timer moves three random items a second; Update clamps to 0..100 and reports the
  // applied change as ▲/▼ in ChangeText.
  const readRows = () =>
    page.evaluate(() =>
      [...document.querySelectorAll('[data-x-name="LiveDataTable"] winui-table-view-row')]
        .map((row) => [...row.children].map((cell) => cell.textContent).join("|"))
        .join("\n"),
    );
  await expect.poll(async () => /▲|▼/.test(await readRows()), { timeout: 20_000 }).toBe(true);
});

test("HierarchyTable nests its rows and the keys expand them", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=TableView");
  const table = page.locator('[data-x-name="HierarchyTable"]');
  const visibleNames = () =>
    table.evaluate((el) =>
      [...el.querySelectorAll("winui-table-view-row")]
        .filter((row) => !row.hasAttribute("hidden"))
        .map((row) => row.children[0]?.textContent),
    );
  // The rows start collapsed: only the four top-level items show.
  await expect.poll(visibleNames).toEqual(["Documents", "Pictures", "Music", "Readme.md"]);

  // The chevron expands a row; its own collapsed children stay hidden.
  await table
    .locator('winui-table-view-row[data-id="1"]')
    .locator("button[part='expand-collapse']")
    .click();
  await expect
    .poll(visibleNames)
    .toEqual(["Documents", "Projects", "Notes.txt", "Pictures", "Music", "Readme.md"]);

  // ArrowLeft collapses the focused row again.
  await table.locator('winui-table-view-row[data-id="1"]').evaluate((row) => {
    (row as HTMLElement).focus();
    row.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
  });
  await expect.poll(visibleNames).toEqual(["Documents", "Pictures", "Music", "Readme.md"]);

  // * expands the focused row and everything below it.
  await table.locator('winui-table-view-row[data-id="1"]').evaluate((row) => {
    (row as HTMLElement).focus();
    row.dispatchEvent(new KeyboardEvent("keydown", { key: "*", bubbles: true }));
  });
  await expect
    .poll(visibleNames)
    .toEqual([
      "Documents",
      "Projects",
      "Roadmap.docx",
      "Budget.xlsx",
      "Notes.txt",
      "Pictures",
      "Music",
      "Readme.md",
    ]);
});

test("CustomColumnsTable renders its template cells", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=TableView");
  const custom = page.locator('[data-x-name="CustomColumnsTable"]');
  const rows = custom.locator("winui-table-view-row");
  await expect(rows).toHaveCount(5);

  const first = rows.first();
  // The Item column pairs a 32px PersonPicture -- initials from the name -- with the name
  // over its category.
  const picture = first.locator("winui-person-picture");
  await expect(picture).toHaveAttribute("initials", "I1");
  await expect(picture).toHaveCSS("width", "32px");
  await expect(first).toContainText("Item 1");
  await expect(first).toContainText("Alpha");
  // Status is the subtle-fill badge, Value the progress bar beside its number, Rating the
  // read-only stars -- Active for the odd first item, 25 of 100, one star.
  await expect(first.locator("span", { hasText: /^Active$/ })).toBeVisible();
  await expect(first.locator("winui-progress-bar")).toHaveJSProperty("value", 0.25);
  await expect(first.locator("winui-rating-control")).toHaveJSProperty("value", 1);
  await expect(first.locator("winui-rating-control")).toHaveAttribute("is-read-only", "");
  // The second item is even: its badge reads Paused.
  await expect(rows.nth(1).locator("span", { hasText: /^Paused$/ })).toBeVisible();
});
