import { test, expect, type Page } from "@playwright/test";

/* The dump strips mixed-content text down to skeletons -- a lone LineBreak for the
   GridView description, four empty Bolds for the ItemsView RichTextBlock -- and
   tools/mixed-text.py + the patcher restore it. These are the gallery's own sentences,
   including the spaces that only survive correct XAML whitespace collapsing
   ("None disables", not "Nonedisables") and the MapControl page's xml:space=preserve. */
const NEEDLES: Record<string, string[]> = {
  ItemsView: [
    "You can enable four different selection modes on the right.",
    "None disables selection all together.",
    "Single allows for only one item to be selected in the collection.",
    "Extended allows the user to select multiple items by using Ctrl+Click",
    "This is a basic ItemsView which uses its default StackLayout layout",
  ],
  TextBlock: [
    "Text in a TextBlock doesn't have to be a simple string.",
    "Text can be bold, italic, or underlined.",
  ],
  GridView: [
    "This is a basic GridView that has the full source code below.",
    "Other samples on this page display only the additional markup",
  ],
  AnimatedIcon: [
    "The following example is a button that the user clicks to load a search experience.",
    "Lottie-Windows",
    "For this example, this sets a custom animation GameSettingsIcon",
  ],
  Clipboard: ["Clipboard:"],
  MapControl: ["to obtain your MapServiceToken."],
  AnimatedVisualPlayer: ["This AnimatedVisualPlayer consumes an animation created using"],
  AppWindowTitleBar: ["For the default title bar and basic scenarios, use the"],
  AccessibilityKeyboard: ["Accessibility is about building experiences that make your Windows app"],
  AccessibilityColorContrast: ["Accessibility is about building experiences"],
  ListView: ["You can enable four different selection modes on the right."],
  Binding: ["Key concepts"],
  NavigationView: ["NavigationView supports hierarchy in Left, LeftCompact"],
  RichEditBox: ["Math mode enables users to have input automatically recognized"],
  Typography: ["Typography helps provide structure and hierarchy to UI."],
  Spacing: ["The use of consistently sized spacing and gutters"],
  Geometry: ["Geometry describes the shape, size and position of UI elements"],
  Acrylic: ["Acrylic Brush might fall back to SolidColor"],
  AppNotification: ["If Do Not Disturb mode is enabled in system settings"],
  CompactSizing: ["Controls that support compact styling"],
  TitleBar: ["For full title bar customization without using the TitleBar"],
  XamlResources: [
    "XAML Resources are defined using the ResourceDictionary element.",
    "App-level: Resources are defined globally",
    "Naming: descriptive keys",
  ],
  /* The gallery's own typo stays: fidelity means copying the source, not fixing it. */
  XamlStyles: ["The definition of styles is similiar to other resources"],
  CustomUserControls: ["A custom control is a reusable component that derives from"],
  EasingFunction: ["Use the Standard easing function for animating general"],
  AppWindow: ["For an AppWindow with OverlappedPresenter"],
  Templates: ["Placement of Templates"],
};

for (const [page, needles] of Object.entries(NEEDLES)) {
  test(`the ${page} page restores its mixed-content text`, async ({ page: p }) => {
    await p.setViewportSize({ width: 1400, height: 900 });
    await p.goto(`/index.html?w=1200&h=800&theme=light&page=${page}`);
    await p.waitForSelector(".sample-frame");
    await expect
      .poll(
        async () => {
          const text = await p.evaluate(
            () => document.querySelector(".sample-frame")?.textContent ?? "",
          );
          return needles.filter((needle) => !text.includes(needle));
        },
        { timeout: 10_000 },
      )
      .toEqual([]);
  });
}

test("no marked block is left as a skeleton", async ({ page }) => {
  /* Twenty pages loaded one after another: webkit on a loaded CI runner took 29.8s
     against the default 30s cap, so the loop gets room to breathe instead of
     racing the clock on every run. */
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1400, height: 900 });
  for (const name of Object.keys(NEEDLES)) {
    await page.goto(`/index.html?w=1200&h=800&theme=light&page=${name}`);
    await page.waitForSelector(".sample-frame");
    const empty = await page.evaluate(
      () =>
        [...document.querySelectorAll(".sample-frame [data-mixed-text]")].filter(
          (el) => !(el.textContent ?? "").trim() && el.children.length > 0,
        ).length,
    );
    expect(empty, name).toBe(0);
  }
});
