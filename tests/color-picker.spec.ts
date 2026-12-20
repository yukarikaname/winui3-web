import { test, expect, type Page } from "@playwright/test";

type PickerElement = HTMLElement & {
  renderRoot: ParentNode;
  color: string;
  isAlphaEnabled: boolean;
  isMoreButtonVisible: boolean;
  isColorSliderVisible: boolean;
};

async function open(page: Page) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ColorPicker");
  await expect(page.locator("winui-color-picker").first()).toBeAttached();
  await page.waitForTimeout(400);
}

/** Toggles the Gallery option checkbox whose label carries the given text. */
async function toggle(page: Page, label: string) {
  await page.evaluate((text) => {
    const checkbox = [...document.querySelectorAll("winui-checkbox")].find((candidate) =>
      (candidate.textContent ?? "").includes(text),
    ) as HTMLElement | undefined;
    checkbox?.click();
  }, label);
  await page.waitForTimeout(250);
}

function parts(page: Page) {
  return page.evaluate(() => {
    const picker = document.querySelector("winui-color-picker") as PickerElement;
    const root = picker.renderRoot;
    const hex = root.querySelector<HTMLInputElement>(".hex");
    return {
      spectrum: !!root.querySelector(".spectrum"),
      valueSlider: !!root.querySelector(".slider.value"),
      alphaSlider: !!root.querySelector(".slider.alpha"),
      alphaText: !!root.querySelector(".alpha-row"),
      moreButton: !!root.querySelector(".more"),
      moreLabel: root.querySelector(".more span")?.textContent ?? "",
      entryGrid: !!root.querySelector(".entry-grid"),
      hex: hex?.value ?? "",
      hexMaxLength: hex?.getAttribute("maxlength") ?? "",
      channels: [...root.querySelectorAll<HTMLInputElement>(".channel-row input")].map(
        (input) => input.value,
      ),
    };
  });
}

test("the gallery's checkboxes decide which parts the picker shows", async ({ page }) => {
  await open(page);
  // The page's checkboxes start as the XAML sets them: alpha and the More button unchecked,
  // every other part checked. ColorPicker.cpp's UpdateVisualState then collapses the alpha
  // slider (alpha disabled) and shows the text entries directly (no More button).
  const initial = await parts(page);
  expect(initial.spectrum).toBe(true);
  expect(initial.valueSlider).toBe(true);
  expect(initial.alphaSlider).toBe(false);
  expect(initial.alphaText).toBe(false);
  expect(initial.moreButton).toBe(false);
  expect(initial.entryGrid).toBe(true);
  // RgbToHex writes six digits while alpha is off.
  expect(initial.hex).toBe("#0067C0");
  expect(initial.hexMaxLength).toBe("7");
  expect(initial.channels).toEqual(["0", "103", "192"]);

  await toggle(page, "Alpha Enabled");
  const alphaOn = await parts(page);
  expect(alphaOn.alphaSlider).toBe(true);
  expect(alphaOn.alphaText).toBe(true);
  // RgbaToHex writes eight digits and the box grows to MaxLength 9.
  expect(alphaOn.hex).toBe("#FF0067C0");
  expect(alphaOn.hexMaxLength).toBe("9");

  await toggle(page, "IsMoreButtonVisible");
  const moreOn = await parts(page);
  expect(moreOn.moreButton).toBe(true);
  expect(moreOn.moreLabel).toBe("More");
  expect(moreOn.entryGrid).toBe(false);

  // The More button opens the text entries and swaps its label to the expanded string.
  await page.evaluate(() => {
    (document.querySelector("winui-color-picker") as PickerElement).renderRoot
      .querySelector<HTMLElement>(".more")
      ?.click();
  });
  await page.waitForTimeout(250);
  const moreOpened = await parts(page);
  expect(moreOpened.moreLabel).toBe("Less");
  expect(moreOpened.entryGrid).toBe(true);

  await toggle(page, "IsColorSliderVisible");
  const sliderOff = await parts(page);
  expect(sliderOff.valueSlider).toBe(false);
});

test("the hex field edits the color and the page's preview rectangle follows", async ({ page }) => {
  await open(page);
  const rect = page.locator('[data-x-name="previewRect"]');
  await expect(rect).toHaveCSS("background-color", "rgb(0, 103, 192)");
  await page.evaluate(() => {
    const input = (
      document.querySelector("winui-color-picker") as PickerElement
    ).renderRoot.querySelector<HTMLInputElement>(".hex")!;
    input.value = "#FF0000";
    input.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await page.waitForTimeout(250);
  const after = await parts(page);
  expect(after.hex).toBe("#FF0000");
  expect(after.channels).toEqual(["255", "0", "0"]);
  await expect(rect).toHaveCSS("background-color", "rgb(255, 0, 0)");
});
