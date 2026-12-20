import { test, expect } from "@playwright/test";
import { bindingListItems } from "../demo/binding-data.generated.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** ListDetailItem.DateCreatedFormatted: "MMM d, yyyy h:mm tt", en-US. */
const formatDate = (iso: string) => {
  const date = new Date(iso);
  const hours = date.getHours() % 12 || 12;
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${MONTHS[date.getMonth()]} ${date.getDate()}, ${date.getFullYear()} ${hours}:${minutes} ${date.getHours() < 12 ? "AM" : "PM"}`;
};

test("the Binding page's list detail shows the selected item", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=Binding");
  const list = page.locator('[data-x-name="ListDetailListView"]');
  const items = list.locator("winui-list-view-item");
  // BindingPage.xaml.cs fills the four ListDetailItems; the row template pairs the SemiBold
  // title with the caption-formatted date.
  await expect(items).toHaveCount(4);
  await expect(items.first()).toContainText("Item 1");
  await expect(items.first()).toContainText("Jun 15, 2025 9:30 AM");

  // The detail pane mirrors the selected item -- SelectedIndex 0 opens on the first.
  const paneText = () =>
    page.evaluate(() => {
      const list = document.querySelector('[data-x-name="ListDetailListView"]');
      const pane = list?.parentElement;
      const blocks = pane ? [...pane.children].find((child) => child !== list)?.children : [];
      return blocks ? [...blocks].map((block) => block.textContent) : [];
    });
  await expect
    .poll(paneText)
    .toEqual([
      bindingListItems[0].Title,
      formatDate(bindingListItems[0].DateCreated),
      bindingListItems[0].Text,
    ]);

  // Selecting another row moves the pane.
  await items.nth(2).click();
  await expect
    .poll(paneText)
    .toEqual([
      bindingListItems[2].Title,
      formatDate(bindingListItems[2].DateCreated),
      bindingListItems[2].Text,
    ]);
});
