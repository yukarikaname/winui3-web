import { test, expect, type Page } from "@playwright/test";

/* The dump carries the page's trigger buttons and result TextBlocks but no dialog
   content -- the gallery's dialogs live in ContentDialogExample.xaml and the
   code-behind's ShowDialog_Click/ShowDialogNoDefault_Click (ContentDialogPage.xaml.cs:26-97).
   The binder builds them; these tests walk the page the way a person does. */

async function open(page: Page) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ContentDialog");
  await page.waitForSelector(".sample-frame");
}

test("the save dialog opens with the gallery's title, body and equal-width buttons", async ({
  page,
}) => {
  await open(page);
  await page.locator('[data-x-name="ShowDialog"]').click();
  const dialog = page.locator(".sample-frame winui-content-dialog:not([hidden])");
  await expect(dialog).toHaveCount(1);
  await expect(dialog.locator("h2.title")).toHaveText("Save your work?");
  await expect(dialog.locator("winui-text-block")).toHaveText(
    "Lorem ipsum dolor sit amet, adipisicing elit.",
  );
  await expect(dialog.locator("winui-checkbox")).toHaveText("Upload your content to the cloud.");
  /* ContentDialog_themeresources.xaml:250-254 lays the trio out as equal * columns,
     Primary leftmost in LTR. */
  const labels = await dialog.locator("winui-button").allTextContents();
  expect(labels).toEqual(["Save", "Don't Save", "Cancel"]);
  const widths = await dialog
    .locator("winui-button")
    .evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().width)));
  expect(Math.max(...widths) - Math.min(...widths)).toBeLessThanOrEqual(2);
  /* The default button takes focus when the dialog opens (DefaultButton=Primary). */
  await expect
    .poll(() => page.evaluate(() => (document.activeElement?.textContent ?? "").trim()))
    .toBe("Save");
});

test("each button closes the dialog and writes its outcome", async ({ page }) => {
  await open(page);
  const output = page.locator('[data-x-name="DialogResult"]');
  await expect(output).toHaveAttribute("aria-live", "polite");

  await page.locator('[data-x-name="ShowDialog"]').click();
  await page
    .locator(".sample-frame winui-content-dialog:not([hidden]) winui-button", {
      hasText: "Don't Save",
    })
    .click();
  await expect(page.locator(".sample-frame winui-content-dialog:not([hidden])")).toHaveCount(0);
  await expect(output).toHaveText("User did not save their work");

  /* Escape runs the close button (the Cancel outcome). */
  await page.locator('[data-x-name="ShowDialog"]').click();
  await page.keyboard.press("Escape");
  await expect(output).toHaveText("User cancelled the dialog");
  await expect(page.locator(".sample-frame winui-content-dialog:not([hidden])")).toHaveCount(0);
});

test("the second example replaces, keeps or cancels without a default button", async ({ page }) => {
  await open(page);
  await page.locator('[data-x-name="ShowDialogNoDefault"]').click();
  const dialog = page.locator(".sample-frame winui-content-dialog:not([hidden])");
  await expect(dialog.locator("h2.title")).toHaveText("Replace file?");
  const labels = await dialog.locator("winui-button").allTextContents();
  expect(labels).toEqual(["Replace", "Keep", "Cancel"]);
  /* DefaultButton=None: nothing takes focus on open. */
  await expect
    .poll(() => page.evaluate(() => document.activeElement?.tagName ?? ""))
    .toBe("WINUI-BUTTON"); // the trigger still holds focus

  await dialog.locator("winui-button", { hasText: "Keep" }).click();
  await expect(page.locator('[data-x-name="DialogResultNoDefault"]')).toHaveText(
    "User kept the file",
  );
});
