import { test, expect, type Locator } from "@playwright/test";

test("ContactsCVS renders 27 contacts in 11 ordered groups", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ListView");
  const list = page.locator('[data-x-name="GroupedListViewCtrl"]');
  await expect(list.locator("winui-list-view-item")).toHaveCount(27, { timeout: 10000 });
  const headers = list.locator(":scope > .group-header");
  await expect(headers).toHaveCount(11);
  expect(await headers.evaluateAll((els) => els.map((el) => el.textContent?.trim()))).toEqual([
    "B",
    "C",
    "D",
    "H",
    "I",
    "L",
    "M",
    "P",
    "R",
    "T",
    "W",
  ]);
  await expect(list.locator("winui-list-view-item").first()).toContainText("Victoria Burke");
  await expect(list.locator("winui-list-view-item").first()).toContainText("Bellows College");
  expect(
    await headers
      .first()
      .locator("winui-text-block")
      .evaluate((el) => getComputedStyle(el).fontSize),
  ).toBe("28px");
  await expect(page.locator('.sample-frame [data-type="CollectionViewSource"]')).toHaveCount(0);

  const sticky = page.locator('[data-x-name="StickySwitch"]');
  await sticky.locator("button").click();
  await expect(list).toHaveAttribute("sticky-groups", "");
  expect(await headers.first().evaluate((el) => getComputedStyle(el).position)).toBe("sticky");
  expect(await headers.first().evaluate((el) => getComputedStyle(el).top)).toBe("0px");
  await sticky.locator("button").click();
  await expect(list).not.toHaveAttribute("sticky-groups", "");
});

test("BaseExample and Control2 receive the same Contact data", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ListView");
  const base = page.locator('[data-x-name="BaseExample"]');
  const control = page.locator('[data-x-name="Control2"]');
  await expect(base.locator("winui-list-view-item")).toHaveCount(27, { timeout: 10000 });
  await expect(control.locator("winui-list-view-item")).toHaveCount(27);
  await expect(base.locator("winui-list-view-item").first()).toHaveText("Kendall Collins");
  await expect(control.locator("winui-list-view-item").first()).toContainText("Kendall Collins");
  await expect(control.locator("winui-list-view-item").first()).toContainText("Adatum Corporation");
  await expect(control.locator("winui-list-view-item").first().locator(".x-shape")).toHaveCSS(
    "width",
    "32px",
  );
});

test("SelectionModeComboBox changes Control2 selection behavior", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ListView");
  const list = page.locator('[data-x-name="Control2"]');
  await expect(list.locator("winui-list-view-item")).toHaveCount(27, { timeout: 10000 });
  const combo = page.locator('.sample-frame winui-combo-box[header="SelectionMode"]');
  await expect(combo).toHaveCount(1);
  await combo.locator("button.root").click();
  await combo.locator(".option").filter({ hasText: "Extended" }).click();
  await expect(list).toHaveAttribute("selection-mode", "extended");

  const items = list.locator("winui-list-view-item");
  await items.nth(0).click();
  await items.nth(1).click({ modifiers: ["ControlOrMeta"] });
  await expect(items.nth(0)).toHaveAttribute("aria-selected", "true");
  await expect(items.nth(1)).toHaveAttribute("aria-selected", "true");

  await combo.locator("button.root").click();
  await combo.locator(".option").filter({ hasText: "None" }).click();
  await expect(list).toHaveAttribute("selection-mode", "none");
  await items.nth(2).click();
  await expect(items.nth(2)).toHaveAttribute("aria-selected", "false");
});

test("the ListView page fills its remaining lists and filters the contact one", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ListView");
  // ListViewPage.xaml.cs:50-95 fills the drag, context-menu, filter and scroll lists from
  // the same contacts; the second drag list carries the three fixed contacts.
  await expect(page.locator('[data-x-name="DragDropListView"] winui-list-view-item')).toHaveCount(
    27,
    { timeout: 10_000 },
  );
  const fixed = page.locator('[data-x-name="DragDropListView2"] winui-list-view-item');
  await expect(fixed).toHaveCount(3);
  await expect(fixed.first()).toContainText("John Doe");
  await expect(fixed.last()).toContainText("Santa Claus");
  await expect(page.locator('[data-x-name="ContextMenuList"] winui-list-view-item')).toHaveCount(
    27,
  );
  await expect(
    page.locator('[data-x-name="RestoreScrollListView"] winui-list-view-item').first(),
  ).toHaveText("1. Kendall Collins");
  await expect(
    page.locator('[data-x-name="ScrollIntoViewListView"] winui-list-view-item'),
  ).toHaveCount(270);
  // Control4 carries the eight image-feed rows; the template pairs the image with the
  // title and the Views/Likes caption row.
  const feed = page.locator('[data-x-name="Control4"] winui-list-view-item');
  await expect(feed).toHaveCount(8);
  await expect(feed.first()).toContainText("Item 1");
  await expect(feed.first().locator("img")).toHaveAttribute("src", /LandscapeImage1\.jpg$/);
  await expect(feed.first()).toContainText("Views");
  await expect(feed.first()).toContainText("Likes");

  // OnFilterChanged keeps the contacts whose first name, last name and company contain the
  // boxes' text, case-insensitively.
  const filtered = page.locator(
    '[data-x-name="FilteredListView"] winui-list-view-item:not([hidden])',
  );
  await expect(filtered).toHaveCount(27);
  await page.evaluate(() => {
    const box = document.querySelector('[data-x-name="FilterByFirstName"]') as HTMLElement & {
      value?: string;
    };
    box.value = "victoria";
    box.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
  });
  await expect(filtered).toHaveCount(1);
  await expect(filtered.first()).toHaveAttribute("value", "Victoria Burke");
});

test("the context-menu list deletes the entry its menu names", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ListView");
  const list = page.locator('[data-x-name="ContextMenuList"]');
  const items = list.locator("winui-list-view-item");
  await expect(items).toHaveCount(27, { timeout: 10_000 });

  /* The list sits below the fold, where the scrolling placeholders hide it; bring it into
     the viewport and wait for the observer to unmark the rows so the menu lands on screen.
     The poll re-scrolls because the page's layout can still shift under a fast runner. */
  await expect
    .poll(async () => {
      await list.evaluate((el) => el.scrollIntoView({ block: "center" }));
      return items.nth(3).evaluate((el) => getComputedStyle(el).visibility);
    })
    .toBe("visible");

  /* The template's ContextFlyout offers a Delete item. The test dispatches the contextmenu
     event the binder listens for -- a placeholder row can flip back to hidden between the
     poll and a real right-click, and the dispatch keeps the step deterministic. The page
     header carries other (hidden) menus, so the content picks this one out. */
  await items.nth(3).dispatchEvent("contextmenu");
  const flyout = page.locator("winui-menu-flyout", { hasText: "Delete" });
  await expect(flyout).toBeVisible();
  await flyout.locator("winui-menu-flyout-item").click();
  await expect(items).toHaveCount(26);

  // A click outside the menu dismisses it without deleting anything.
  await items.nth(1).dispatchEvent("contextmenu");
  await expect(flyout).toBeVisible();
  await page.evaluate(() => {
    document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  });
  await expect(flyout).toBeHidden();
  await expect(items).toHaveCount(26);
});

test("the drag-and-drop lists move an item between them", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ListView");
  const source = page.locator('[data-x-name="DragDropListView"] winui-list-view-item');
  const target = page.locator('[data-x-name="DragDropListView2"] winui-list-view-item');
  const sourceList = page.locator('[data-x-name="DragDropListView"]');
  await expect(source).toHaveCount(27, { timeout: 10_000 });
  await expect(target).toHaveCount(3);

  /* The real dragTo drives Chromium's HTML5 drag interception, which drops events under
     CI load; the component reads only the events' targets, never the DataTransfer, so the
     drag replays as the events it carries -- dragstart on the item, dragover and drop on
     the target, dragend on the source list (list-view.ts:121-124). */
  const drag = async (from: Locator, to: Locator) => {
    await from.dispatchEvent("dragstart");
    await to.dispatchEvent("dragover");
    await to.dispatchEvent("drop");
    await sourceList.dispatchEvent("dragend");
  };

  // Drag the first contact from the full list onto the second list's first item; the row
  // lands before the drop target (onDrop's target.before(dragged)).
  await drag(source.first(), target.first());
  await expect(source).toHaveCount(26);
  await expect(target).toHaveCount(4);
  await expect(target.first()).toContainText("Kendall Collins");

  // Dragging back within the source list still reorders through the component.
  await drag(source.nth(0), source.nth(2));
  await expect(source.nth(0)).not.toContainText("Kendall Collins");
});

test("the restore-scroll example saves and returns to the viewport's top item", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ListView");
  const list = page.locator('[data-x-name="RestoreScrollListView"]');
  const items = list.locator("winui-list-view-item");
  await expect(items).toHaveCount(27, { timeout: 10_000 });
  /* The app can still be transitioning the page view in when the items land, and a
     display:none subtree measures as all zeroes -- wait for the list to be on screen. */
  await expect(list).toBeVisible();
  const setScroll = (value: number) =>
    list.evaluate((el, top) => {
      (el.renderRoot.querySelector(".items") as HTMLElement).scrollTop = top;
    }, value);
  const scrollTop = () =>
    list.evaluate((el) => (el.renderRoot.querySelector(".items") as HTMLElement).scrollTop);

  // The restore button starts disabled; saving the position enables it.
  const restore = page.locator('[data-x-name="RestorePositionButton"]');
  await expect(restore).toBeDisabled();
  await setScroll(400);
  const topKey = await items.evaluateAll((rows) => {
    const host = rows[0].closest("winui-list-view") as HTMLElement & { renderRoot: ShadowRoot };
    const scroller = host.renderRoot.querySelector(".items") as HTMLElement;
    const top = scroller.getBoundingClientRect().top;
    const item = rows.find((row) => row.getBoundingClientRect().bottom > top);
    return item?.textContent ?? "";
  });
  expect(topKey).not.toBe("");
  await page.locator('[data-x-name="SavePositionButton"]').click();
  await expect(restore).toBeEnabled();

  // Scroll away, restore, and the list returns to the saved top item and offset.
  await setScroll(0);
  await expect.poll(scrollTop).toBe(0);
  await restore.click();
  await expect.poll(async () => Math.abs((await scrollTop()) - 400)).toBeLessThan(4);
  const restoredKey = await items.evaluateAll((rows) => {
    const host = rows[0].closest("winui-list-view") as HTMLElement & { renderRoot: ShadowRoot };
    const scroller = host.renderRoot.querySelector(".items") as HTMLElement;
    const top = scroller.getBoundingClientRect().top;
    const item = rows.find((row) => row.getBoundingClientRect().bottom > top);
    return item?.textContent ?? "";
  });
  expect(restoredKey).toBe(topKey);
});

test("the inverted message list seeds, bubbles and answers its buttons", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ListView");
  const list = page.locator('[data-x-name="InvertedListView"]');
  const items = list.locator("winui-list-view-item");
  // The constructor seeds the first message so the list is not empty, and the panel
  // aligns to the bottom.
  await expect(items).toHaveCount(1, { timeout: 10_000 });
  await expect(items.first()).toContainText("Message 1");
  await expect(list).toHaveAttribute("panel-alignment", "end");

  // The buttons carry no x:Name, so the test finds them by content the way the binder does.
  const clickButton = (label: string) =>
    page.evaluate((text) => {
      const list = document.querySelector('[data-x-name="InvertedListView"]');
      const button = [
        ...(list?.closest(".x-example")?.querySelectorAll("winui-button") ?? []),
      ].find((candidate) => candidate.textContent?.trim() === text);
      (button as HTMLElement | undefined)?.click();
    }, label);

  // Send Message adds the next right-aligned message; Receive Message a left-aligned one.
  await clickButton("Send Message");
  await expect(items).toHaveCount(2);
  await expect(items.last()).toContainText("Message 2");
  await clickButton("Receive Message");
  await expect(items).toHaveCount(3);
  await expect(items.nth(2)).toContainText("Message 3");

  // KeepLastItemInView: the newest message stays in view at the bottom of the list.
  await expect
    .poll(() =>
      list.evaluate((el) => {
        const scroller = el.renderRoot.querySelector(".items");
        const last = el.querySelectorAll("winui-list-view-item");
        const lastRect = last[last.length - 1].getBoundingClientRect();
        return Math.abs(lastRect.bottom - scroller.getBoundingClientRect().bottom);
      }),
    )
    .toBeLessThan(20);
});

test("the ScrollIntoView example scrolls the list to the chosen index", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ListView");
  const list = page.locator('[data-x-name="ScrollIntoViewListView"]');
  await expect(list.locator("winui-list-view-item")).toHaveCount(270, { timeout: 10_000 });
  // The page view can still be hidden while the items land; the geometry below needs it on screen.
  await expect(list).toBeVisible();
  // The button carries no x:Name, so the test finds it the way the binder does.
  const clickScroll = () =>
    page.evaluate(() => {
      const list = document.querySelector('[data-x-name="ScrollIntoViewListView"]');
      const button = [
        ...(list?.closest(".x-example")?.querySelectorAll("winui-button") ?? []),
      ].find((candidate) => candidate.textContent?.trim() === "Scroll into view");
      (button as HTMLElement | undefined)?.click();
    });

  /* The NumberBox opens at 10; Default centres the item in the list. A loaded runner can
     lose the click, so each poll attempt re-clicks until the list actually moves -- the
     scroll is idempotent for the same index and alignment. */
  await expect
    .poll(
      async () => {
        await clickScroll();
        return list.evaluate((el) => {
          const item = el.querySelectorAll("winui-list-view-item")[10].getBoundingClientRect();
          const host = el.getBoundingClientRect();
          return Math.abs(item.top + item.height / 2 - (host.top + host.height / 2));
        });
      },
      { timeout: 10_000 },
    )
    .toBeLessThan(20);

  // Leading aligns the item to the start edge.
  await page.evaluate(() => {
    const box = document.querySelector('[data-x-name="ScrollIndexNumberBox"]') as HTMLElement & {
      value?: number;
    };
    box.value = 200;
    const combo = document.querySelector(
      '[data-x-name="ScrollAlignmentComboBox"]',
    ) as HTMLElement & { selectedIndex?: number };
    combo.selectedIndex = 1;
  });
  await expect
    .poll(
      async () => {
        await clickScroll();
        return list.evaluate((el) => {
          const item = el.querySelectorAll("winui-list-view-item")[200].getBoundingClientRect();
          return Math.abs(item.top - el.getBoundingClientRect().top);
        });
      },
      { timeout: 10_000 },
    )
    .toBeLessThan(10);
});
