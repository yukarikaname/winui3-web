import { test, expect } from "@playwright/test";

test("the generated RichTextBlocks preserve inline text, formatting and links", async ({
  page,
}) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=RichTextBlock");
  const blocks = page.locator(".sample-frame winui-rich-text-block");
  await expect(blocks).toHaveCount(4);
  await expect(blocks.nth(0)).toHaveText("I am a RichTextBlock.");
  const formatted = blocks.nth(1).getByText("formatted text", { exact: true });
  await expect(formatted).toHaveCSS("font-style", "italic");
  await expect(formatted).toHaveCSS("font-weight", "700");
  const link = blocks.nth(1).locator("a");
  await expect(link).toHaveText("hyperlinks");
  await expect(link).toHaveAttribute(
    "href",
    "https://learn.microsoft.com/windows/windows-app-sdk/api/winrt/microsoft.ui.xaml.Documents.Hyperlink",
  );
  await expect(blocks.nth(1)).toContainText("inline images, and other rich content.");
  await expect(blocks.nth(1)).toContainText(
    "RichTextBlock also supports a built-in overflow model.",
  );
  await expect(blocks.nth(1)).toHaveAttribute("selection-highlight-color", "Green");
  await expect(blocks.nth(2)).toHaveAttribute("text-alignment", "3");
  await expect(blocks.nth(2)).toHaveCSS("text-align", "justify");
  await expect(page.locator('.sample-frame [data-type="Paragraph"]')).toHaveCount(0);
  await expect(page.locator('.sample-frame [data-type="Run"]')).toHaveCount(0);
  await expect(page.locator('.sample-frame [data-type="Hyperlink"]')).toHaveCount(0);
});

test("TextHighlighter keeps the C# range and follows the selected color", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=RichTextBlock");
  const block = page.locator('[data-x-name="TextHighlightingRichTextBlock"]');
  const mark = block.locator(".x-text-highlight");
  await expect(mark).toHaveCount(1);
  await expect(mark).toHaveText("consectetur");
  await expect(mark).toHaveCSS("background-color", "rgb(255, 255, 0)");
  const example = page.locator(".x-example").filter({ has: block });
  const combo = example.locator("winui-combo-box");
  await expect(combo).toHaveAttribute("selected", "Yellow");
  for (const [name, rgb] of [
    ["Red", "rgb(255, 0, 0)"],
    ["Blue", "rgb(0, 0, 255)"],
  ] as const) {
    await combo.locator(".root").click();
    await expect(combo.locator(".root")).toHaveAttribute("aria-expanded", "true");
    await combo.getByRole("option", { name, exact: true }).click();
    await expect(mark).toHaveText("consectetur");
    await expect(mark).toHaveCSS("background-color", rgb);
    await expect(block.locator(".x-text-highlight")).toHaveCount(1);
  }
});

test("RichTextBlock applies selection, wrapping and alignment to its own box", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const block = document.createElement("winui-rich-text-block") as any;
    block.id = "probe";
    block.selectionHighlightColor = "Green";
    block.textAlignment = "3";
    block.textWrapping = "2";
    block.isTextSelectionEnabled = true;
    const paragraph = document.createElement("p");
    paragraph.textContent = "Selectable rich text";
    block.append(paragraph);
    document.body.append(block);
    await block.updateComplete;
  });
  const block = page.locator("#probe");
  await expect(block).toHaveCSS("text-align", "justify");
  await expect(block).toHaveCSS("white-space", "normal");
  await expect(block).toHaveCSS("user-select", "text");
  expect(
    await block.evaluate((el) => getComputedStyle(el).getPropertyValue("--winui-selection")),
  ).toBe("Green");
});
