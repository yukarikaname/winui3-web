import { test, expect } from "@playwright/test";

async function mountNav(page: import("@playwright/test").Page, open: boolean) {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async (isOpen) => {
    const nav = document.createElement("winui-navigation-view") as HTMLElement & {
      id: string;
      open: boolean;
      updateComplete: Promise<unknown>;
    };
    nav.id = "probe";
    nav.open = isOpen;
    nav.innerHTML =
      '<winui-navigation-item id="parent" value="parent" icon="Home" expandable>Parent' +
      '<winui-navigation-item id="child" slot="children" value="child">Child</winui-navigation-item>' +
      "</winui-navigation-item>";
    document.body.append(nav);
    await nav.updateComplete;
    // The child row only lays out while its group is open.
    (document.querySelector("#parent") as HTMLElement & { expanded: boolean }).expanded = isOpen;
    await nav.updateComplete;
  }, open);
}

const inset = (page: import("@playwright/test").Page, id: string) =>
  page.evaluate((name) => {
    const item = document.querySelector("#" + name) as HTMLElement & { shadowRoot: ShadowRoot };
    const button = item.shadowRoot.querySelector("button")!.getBoundingClientRect();
    const label = item.shadowRoot.querySelector(".label")!.getBoundingClientRect();
    return Math.round(label.left - button.left);
  }, id);

test("navigation rows keep the source icon column and depth indent", async ({ page }) => {
  await mountNav(page, true);
  await page.waitForTimeout(200);
  // Parent: a 40px icon column (CompactPaneLength - 8) and the content presenter's 4px margin.
  expect(await inset(page, "parent")).toBe(44);
  // Child: the same 40px column plus Depth(1) * 31px indentation.
  expect(await inset(page, "child")).toBe(75);
});

test("compact flyout rows drop the pane indent and size to their content", async ({ page }) => {
  await mountNav(page, false);
  await page.evaluate(() => {
    const parent = document.querySelector("#parent") as HTMLElement & { shadowRoot: ShadowRoot };
    parent.shadowRoot.querySelector<HTMLButtonElement>("button")!.click();
  });
  await page.waitForFunction(() => {
    const surface = document.querySelector("[data-nav-flyout]");
    const row = surface?.querySelector("winui-navigation-item") as
      (HTMLElement & { shadowRoot: ShadowRoot | null }) | null;
    return row?.shadowRoot?.querySelector(".label") != null;
  });
  const flyout = await page.evaluate(() => {
    const surface = document.querySelector("[data-nav-flyout]") as HTMLElement;
    const child = surface.querySelector("winui-navigation-item") as HTMLElement & {
      shadowRoot: ShadowRoot;
    };
    const button = child.shadowRoot.querySelector("button")!.getBoundingClientRect();
    const label = child.shadowRoot.querySelector(".label") as HTMLElement;
    return {
      width: Math.round(surface.getBoundingClientRect().width),
      inset: Math.round(label.getBoundingClientRect().left - button.left),
      align: getComputedStyle(label).textAlign,
    };
  });
  // The flyout is a menu: it does not reserve the pane's icon column, so the label starts at
  // the 4px presenter margin plus the content presenter's 4px, like a MenuFlyout row.
  expect(flyout.inset).toBe(12);
  // The label fills the row, so it must not let the button's default centring move the words.
  expect(flyout.align).toBe("start");
  expect(flyout.width).toBeLessThan(200);
});
