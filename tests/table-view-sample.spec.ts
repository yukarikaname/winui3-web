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
  // The Updates toggle pauses the timer; hold it off to inspect the initial shape.
  const setUpdates = (on: boolean) =>
    page
      .locator('[data-x-name="LiveUpdatesToggle"]')
      .evaluate((toggle: HTMLElement & { checked: boolean }, value) => {
        toggle.checked = value;
      }, on);
  await setUpdates(false);
  await expect(live).toHaveCount(9);
  // The Loaded handler sorts the Value column descending once: 88 leads.
  await expect(live.first()).toHaveText("Alpha 288–");

  // The shaping combo re-shapes the projection: grouped buckets the rows by Trend, and the
  // hierarchy nests them under their parents, expanded.
  const combo = page.locator('[data-x-name="LiveShapingModeComboBox"]');
  await combo.getByRole("combobox").click();
  await page.getByRole("option", { name: "Grouped by trend", exact: true }).click();
  await expect
    .poll(() => page.locator('[data-x-name="LiveDataTable"] winui-table-view-group').count())
    .toBeGreaterThan(0);
  await combo.getByRole("combobox").click();
  await page.getByRole("option", { name: "Hierarchy", exact: true }).click();
  await expect
    .poll(() =>
      page.evaluate(() =>
        [...document.querySelectorAll('[data-x-name="LiveDataTable"] winui-table-view-row')].some(
          (row) => row.dataset.parent !== undefined && !row.hasAttribute("hidden"),
        ),
      ),
    )
    .toBe(true);

  // The timer moves three random items a second; Update clamps to 0..100 and reports the
  // applied change as ▲/▼ in ChangeText.
  await setUpdates(true);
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

  // The chevron expands a row; its own collapsed children stay hidden. A loaded runner
  // can leave the small shadow target unstable under a real click, so the test
  // dispatches the click the row's toggle handler listens for.
  await table
    .locator('winui-table-view-row[data-id="1"]')
    .locator("button[part='expand-collapse']")
    .dispatchEvent("click");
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

  // The page's buttons drive TableView.ExpandAllRows/CollapseAllRows.
  await page.locator('winui-button[aria-label="Expand all rows"]').click();
  await expect.poll(async () => (await visibleNames()).length).toBe(13);
  await page.locator('winui-button[aria-label="Collapse all rows"]').click();
  await expect.poll(async () => (await visibleNames()).length).toBe(4);
});

test("the HierarchyFilterBox keeps matching rows with their ancestors", async ({ page }) => {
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

  // "jpg" keeps Beach.jpg and Sunset.jpg plus the folders that lead to them, and the
  // ancestors stay expanded while the filter is active.
  await page.locator('[data-x-name="HierarchyFilterBox"] input').first().click();
  await page.keyboard.type("jpg");
  await expect.poll(visibleNames).toEqual(["Pictures", "Vacation", "Beach.jpg", "Sunset.jpg"]);

  // Clearing the box restores the pre-filter state: the four top-level rows, collapsed.
  for (let i = 0; i < 3; i++) await page.keyboard.press("Backspace");
  await expect.poll(visibleNames).toEqual(["Documents", "Pictures", "Music", "Readme.md"]);

  // A different word swaps the kept rows; Notes.txt hangs off Documents, not Projects.
  await page.keyboard.type("notes");
  await expect.poll(visibleNames).toEqual(["Documents", "Notes.txt"]);
  for (let i = 0; i < 5; i++) await page.keyboard.press("Backspace");
  await expect.poll(visibleNames).toEqual(["Documents", "Pictures", "Music", "Readme.md"]);
});

test("FilteringGroupingTable filters, groups and answers its buttons", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=TableView");
  const table = page.locator('[data-x-name="FilteringGroupingTable"]');
  const read = () =>
    table.evaluate((el: any) => {
      const kids = [...el.children];
      const empty = el.renderRoot.querySelector(".empty");
      return {
        headers: kids
          .filter((k: any) => k.tagName === "WINUI-TABLE-VIEW-GROUP")
          .map((g: any) => `${g.key}(${g.itemCount})`),
        visibleRows: kids.filter(
          (k: any) => k.tagName === "WINUI-TABLE-VIEW-ROW" && !k.hasAttribute("hidden"),
        ).length,
        empty: empty && !empty.hidden ? (empty.textContent ?? "").trim() : null,
      };
    });
  // ApplyGrouping groups by Category while the combo stays at its default index 1: the three
  // categories in first-appearance order, every group open (m_defaultExpanded true).
  await expect
    .poll(read)
    .toEqual({ headers: ["Alpha(4)", "Beta(4)", "Gamma(4)"], visibleRows: 12, empty: null });

  // The page's buttons drive TableView.ExpandAllGroups/CollapseAllGroups.
  await page.locator('winui-button[aria-label="Collapse all groups"]').click();
  await expect.poll(async () => (await read()).visibleRows).toBe(0);
  await page.locator('winui-button[aria-label="Expand all groups"]').click();
  await expect.poll(async () => (await read()).visibleRows).toBe(12);

  // The whole band is the toggle target: clicking Alpha hides its four rows and back.
  await table.locator("winui-table-view-group").first().click();
  await expect.poll(async () => (await read()).visibleRows).toBe(8);
  await table.locator("winui-table-view-group").first().click();
  await expect.poll(async () => (await read()).visibleRows).toBe(12);

  // FilterBox_TextChanged keeps the items whose Name or Category contains the text.
  await page.locator('[data-x-name="FilterBox"] input').first().click();
  await page.keyboard.type("alpha");
  await expect.poll(read).toEqual({ headers: ["Alpha(4)"], visibleRows: 4, empty: null });

  // ...and the EmptyTemplate text shows when nothing matches. Backspace clears one character
  // at a time: WebKit on macOS takes Meta+A for select-all, not Control+A.
  for (let i = 0; i < 5; i++) await page.keyboard.press("Backspace");
  await page.keyboard.type("zzz");
  await expect
    .poll(read)
    .toEqual({ headers: [], visibleRows: 0, empty: "No items match the filter." });

  // Switching the combo to None clears the grouping; the filter still applies. The combo is
  // not editable, so its whole face is the combobox button (no separate chevron).
  const combo = page.locator('[data-x-name="GroupByComboBox"]');
  await combo.getByRole("combobox").click();
  await page.getByRole("option", { name: "None", exact: true }).click();
  await expect
    .poll(read)
    .toEqual({ headers: [], visibleRows: 0, empty: "No items match the filter." });

  // Clearing the filter brings all twelve rows back, flat.
  await page.locator('[data-x-name="FilterBox"] input').first().click();
  for (let i = 0; i < 3; i++) await page.keyboard.press("Backspace");
  await expect.poll(read).toEqual({ headers: [], visibleRows: 12, empty: null });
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
