import { test, expect, type Page } from "@playwright/test";

/** Mount one control from the fixture page and wait for it to render. */
async function mount(page: Page, tag: string, html = "") {
  await page.goto("/tests/fixture.html");
  await page.evaluate(
    ({ tag, html }) => {
      const host = document.createElement(tag);
      host.id = "probe";
      if (html) host.innerHTML = html;
      document.body.append(host);
    },
    { tag, html },
  );
  await settle(page);
}

async function settle(page: Page) {
  await page.evaluate(async () => {
    const host = document.querySelector("#probe") as HTMLElement & {
      updateComplete?: Promise<unknown>;
    };
    if (host?.updateComplete) await host.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
  });
}

/** Open a menu the way its owner does: drop the hidden flag. */
async function show(page: Page) {
  await page.evaluate(() => {
    (document.querySelector("#probe") as HTMLElement & { hidden: boolean }).hidden = false;
  });
  await settle(page);
  // The first WebKit frame can still be mid-layout; wait for a stable height before measuring.
  await page.evaluate(async () => {
    const host = document.querySelector("#probe") as HTMLElement;
    let last = -1;
    for (let frame = 0; frame < 20; frame += 1) {
      await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
      const height = host.getBoundingClientRect().height;
      if (height > 0 && height === last) return;
      last = height;
    }
  });
}

const MENU = `
  <winui-menu-flyout-item>New</winui-menu-flyout-item>
  <winui-menu-flyout-item icon="Copy" accelerator="Ctrl+Shift+O">Copy</winui-menu-flyout-item>
  <winui-menu-flyout-separator></winui-menu-flyout-separator>
  <winui-menu-flyout-item>Delete</winui-menu-flyout-item>
`;

test("menu rows take the mouse/keyboard metrics and stay inside the presenter", async ({
  page,
}) => {
  await mount(page, "winui-menu-flyout", MENU);
  await show(page);

  const metrics = await page.evaluate(() => {
    const menu = document.querySelector("#probe") as HTMLElement;
    const items = [...menu.querySelectorAll("winui-menu-flyout-item")];
    const plain = items[0].shadowRoot!.querySelector("button") as HTMLButtonElement;
    const icon = items[1].shadowRoot!.querySelector(".icon") as HTMLElement;
    const iconButton = items[1].shadowRoot!.querySelector("button") as HTMLButtonElement;
    const accelerator = items[1].shadowRoot!.querySelector(".accelerator") as HTMLElement;
    const label = items[1].shadowRoot!.querySelector(".label") as HTMLElement;
    const box = (element: Element) => {
      const rect = element.getBoundingClientRect();
      return {
        left: rect.left,
        right: rect.right,
        top: rect.top,
        bottom: rect.bottom,
        width: rect.width,
        height: rect.height,
      };
    };
    const menuStyle = getComputedStyle(menu);
    const plainStyle = getComputedStyle(plain);
    const acceleratorStyle = getComputedStyle(accelerator);
    return {
      menu: { minWidth: menuStyle.minWidth, minHeight: menuStyle.minHeight, ...box(menu) },
      plain: {
        padding: plainStyle.padding,
        margin: plainStyle.margin,
        ...box(plain),
      },
      icon: box(icon),
      iconButton: box(iconButton),
      label: { left: box(label).left, right: box(label).right },
      accelerator: {
        margin: acceleratorStyle.margin,
        fontSize: acceleratorStyle.fontSize,
        lineHeight: acceleratorStyle.lineHeight,
        textAlign: acceleratorStyle.textAlign,
        left: box(accelerator).left,
        right: box(accelerator).right,
      },
    };
  });

  /* MenuFlyoutThemeMinHeight 32 and FlyoutThemeMinWidth 96
     (MenuFlyout_themeresources.xaml:256,283; generic.xaml:53). */
  expect(metrics.menu.minWidth).toBe("96px");
  expect(metrics.menu.minHeight).toBe("32px");
  /* MenuFlyoutItemThemePaddingNarrow 11,4,11,5 for a mouse or keyboard opened flyout
     (MenuFlyoutItemBase_Partial.cpp:56-59; MenuFlyout_themeresources.xaml:261). */
  expect(metrics.plain.padding).toBe("4px 11px 5px");
  expect(metrics.plain.margin).toBe("2px 4px");
  /* 4 + 20 + 5 of padding around the 20px body line (MenuFlyoutItemThemePaddingNarrow). */
  expect(Math.round(metrics.plain.height)).toBe(29);
  /* MenuFlyoutItemMargin 4,2,4,2 inside the 1px presenter border. */
  expect(Math.round(metrics.plain.left - metrics.menu.left)).toBe(5);
  expect(Math.round(metrics.menu.right - metrics.plain.right)).toBe(5);
  /* IconPlaceholder indents the text by 28 (MenuFlyoutItemPlaceholderThemeThickness): the 16px
     icon plus 12, after the 11px item padding. */
  expect(Math.round(metrics.label.left - metrics.icon.left)).toBe(28);
  /* CaptionTextBlockStyle at Margin 24,4,0,0, right aligned (MenuFlyout_themeresources.xaml:393). */
  expect(metrics.accelerator.margin).toBe("4px 0px 0px 24px");
  expect(metrics.accelerator.fontSize).toBe("12px");
  expect(metrics.accelerator.lineHeight).toBe("16px");
  expect(metrics.accelerator.textAlign).toBe("right");
  /* The label ends 24 short of the accelerator, and the accelerator ends on the 11px padding. */
  expect(Math.round(metrics.accelerator.left - metrics.label.right)).toBe(24);
  expect(Math.round(metrics.iconButton.right - metrics.accelerator.right)).toBe(11);
});

test("a separator is the full width 3px band", async ({ page }) => {
  await mount(page, "winui-menu-flyout", MENU);
  await show(page);

  const state = await page.evaluate(() => {
    const menu = document.querySelector("#probe") as HTMLElement;
    const items = [...menu.querySelectorAll("winui-menu-flyout-item")];
    const above = items[1].shadowRoot!.querySelector("button")!.getBoundingClientRect();
    const below = items[items.length - 1]
      .shadowRoot!.querySelector("button")!
      .getBoundingClientRect();
    const separator = menu.querySelector("winui-menu-flyout-separator") as HTMLElement;
    const style = getComputedStyle(separator);
    const menuRect = menu.getBoundingClientRect();
    const rect = separator.getBoundingClientRect();
    return {
      height: style.height,
      margin: style.margin,
      left: rect.left,
      right: rect.right,
      top: rect.top,
      bottom: rect.bottom,
      aboveBottom: above.bottom,
      belowTop: below.top,
      menuLeft: menuRect.left,
      menuRight: menuRect.right,
    };
  });

  /* MenuFlyoutSeparatorHeight 1 with MenuFlyoutSeparatorThemePadding -4,1,-4,1: the 1px rule
     plus 1px either side, reaching the presenter edge (MenuFlyout_themeresources.xaml:254-258). */
  expect(state.height).toBe("1px");
  expect(state.margin).toBe("1px 0px");
  /* 2px of item margin plus the separator's own 1px keeps 3px around the rule. */
  expect(Math.round(state.top - state.aboveBottom)).toBe(3);
  expect(Math.round(state.belowTop - state.bottom)).toBe(3);
  expect(Math.round(state.left - state.menuLeft)).toBe(1);
  expect(Math.round(state.menuRight - state.right)).toBe(1);
});

test("the menu starts on its first command and arrows wrap past separators", async ({ page }) => {
  await mount(
    page,
    "winui-menu-flyout",
    `
      <winui-menu-flyout-item>One</winui-menu-flyout-item>
      <winui-menu-flyout-separator></winui-menu-flyout-separator>
      <winui-menu-flyout-item disabled>Two</winui-menu-flyout-item>
      <winui-menu-flyout-item>Three</winui-menu-flyout-item>
    `,
  );
  await show(page);

  const one = page.locator("winui-menu-flyout-item button").nth(0);
  const three = page.locator("winui-menu-flyout-item button").nth(2);
  /* FlyoutBase focuses the presenter's first focusable child on open
     (FlyoutBase_partial.cpp:2254-2312). */
  await expect(one).toBeFocused();

  /* Separators and disabled items are skipped (MenuFlyoutPresenter_Partial.cpp:158-200). */
  await page.keyboard.press("ArrowDown");
  await expect(three).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(one).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(three).toBeFocused();

  /* Tab is swallowed so the focus cannot leave the menu (MenuFlyoutKeyPressProcess.h:27-30). */
  await page.keyboard.press("Tab");
  await expect(three).toBeFocused();
});

const BAR = `
  <winui-menu-bar-item id="file">
    <span slot="label">File</span>
    <winui-menu-flyout>
      <winui-menu-flyout-item>New</winui-menu-flyout-item>
      <winui-menu-flyout-item>Open</winui-menu-flyout-item>
    </winui-menu-flyout>
  </winui-menu-bar-item>
  <winui-menu-bar-item id="edit">
    <span slot="label">Edit</span>
    <winui-menu-flyout>
      <winui-menu-flyout-item>Undo</winui-menu-flyout-item>
    </winui-menu-flyout>
  </winui-menu-bar-item>
`;

const isOpen = (page: Page, id: string) =>
  page.evaluate((id) => document.querySelector(id)!.hasAttribute("open"), id);

test("hovering another bar item switches the open flyout", async ({ page }) => {
  await mount(page, "winui-menu-bar", BAR);
  await page.click("#file button");
  await expect(page.locator("#file winui-menu-flyout-item button").first()).toBeFocused();

  /* MenuBarItem::OnMenuBarItemPointerEntered opens the hovered item's flyout while a flyout in
     the bar is open (MenuBarItem.cpp:130-141). */
  await page.hover("#edit button");
  await expect.poll(() => isOpen(page, "#edit")).toBe(true);
  expect(await isOpen(page, "#file")).toBe(false);
  await expect(page.locator("#edit winui-menu-flyout-item button").first()).toBeFocused();
});

test("left and right inside an open menu open the neighbouring menu", async ({ page }) => {
  await mount(page, "winui-menu-bar", BAR);
  await page.click("#file button");
  await expect(page.locator("#file winui-menu-flyout-item button").first()).toBeFocused();

  /* MenuBarItem::OpenFlyoutFrom closes the flyout, focuses the neighbour and opens its flyout
     (MenuBarItem.cpp:295-320, driven by MenuBarItem::OnPresenterKeyDown). */
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => isOpen(page, "#edit")).toBe(true);
  expect(await isOpen(page, "#file")).toBe(false);
  await expect(page.locator("#edit winui-menu-flyout-item button").first()).toBeFocused();

  await page.keyboard.press("ArrowLeft");
  await expect.poll(() => isOpen(page, "#file")).toBe(true);
  expect(await isOpen(page, "#edit")).toBe(false);
});

test("enter runs the highlighted command and closes the menu", async ({ page }) => {
  await mount(page, "winui-menu-bar", BAR);
  await page.evaluate(() => {
    const item = document.querySelector("#file winui-menu-flyout-item")!;
    (window as unknown as { invoked: number }).invoked = 0;
    item.addEventListener("invoke", () => {
      (window as unknown as { invoked: number }).invoked += 1;
    });
  });
  await page.click("#file button");
  await expect(page.locator("#file winui-menu-flyout-item button").first()).toBeFocused();

  /* Enter invokes the focused item (KeyPress::MenuFlyout KeyUp, MenuFlyoutKeyPressProcess.h:
     123-145) and the bar does not take the key back for itself. */
  await page.keyboard.press("Enter");
  expect(await page.evaluate(() => (window as unknown as { invoked: number }).invoked)).toBe(1);
  await expect.poll(() => isOpen(page, "#file")).toBe(false);
});
