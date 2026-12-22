import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, props: Record<string, string> = {}) {
  await page.goto("/tests/fixture.html");
  await page.evaluate((props) => {
    const bar = document.createElement("winui-command-bar");
    bar.id = "probe";
    for (const [name, value] of Object.entries(props)) bar.setAttribute(name, value);
    bar.innerHTML =
      '<winui-app-bar-button icon="Add" label="Add"></winui-app-bar-button>' +
      '<winui-app-bar-button icon="Edit" label="Edit"></winui-app-bar-button>' +
      /* The Gallery's secondary command is Icon="Setting" (CommandBarPage.xaml:71) — the
         singular name the icon set carries. */
      '<winui-app-bar-button slot="secondary" icon="Setting" label="Settings"></winui-app-bar-button>';
    document.body.append(bar);
  }, props);
  await page.evaluate(async () => {
    const bar = document.querySelector("#probe") as HTMLElement & {
      updateComplete: Promise<unknown>;
    };
    await bar.updateComplete;
  });
}

test("secondary commands stay behind the 20px ellipsis until it is invoked", async ({ page }) => {
  await mount(page);
  expect(await page.locator("#probe .bar").evaluate((el) => getComputedStyle(el).minHeight)).toBe(
    "48px",
  );
  await expect(page.locator("#probe .more")).toBeVisible();
  await expect(page.locator("#probe .more svg")).toHaveAttribute("width", "1em");

  await page.locator("#probe .more").click();
  const flyout = page.locator("#probe winui-command-bar-flyout");
  await expect(flyout).toBeVisible();
  await expect(flyout.locator("winui-app-bar-button").first()).toContainText("Settings");
  await page.locator("body").click({ position: { x: 0, y: 0 } });
  await expect(page.locator("#probe winui-command-bar-flyout")).toHaveCount(0);
});

test("isOpen puts secondary commands inline and hides the overflow button", async ({ page }) => {
  await mount(page, { "is-open": "" });
  const inline = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const slot = host.shadowRoot.querySelector('slot[name="secondary"]') as HTMLSlotElement;
    return slot.assignedElements().length;
  });
  expect(inline).toBe(1);
  await expect(page.locator("#probe .more")).toHaveCount(0);
  await expect(page.locator("#probe winui-command-bar-flyout")).toHaveCount(0);
});

test("DefaultLabelPosition=Right uses the label-on-right button layout", async ({ page }) => {
  await mount(page, { "default-label-position": "right" });
  const button = page.locator("#probe winui-app-bar-button").first();
  expect(
    await button.evaluate(
      (host) => getComputedStyle(host.shadowRoot!.querySelector("button")!).flexDirection,
    ),
  ).toBe("row");
  expect(
    await button.evaluate(
      (host) => getComputedStyle(host.shadowRoot!.querySelector("button")!).minHeight,
    ),
  ).toBe("48px");
  expect(
    await button.evaluate(
      (host) => getComputedStyle(host.shadowRoot!.querySelector(".label")!).marginLeft,
    ),
  ).toBe("8px");
});

test("the CommandBar sample maps primary and secondary commands", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=CommandBar");
  await page.waitForSelector(".sample-frame winui-command-bar");
  const bar = page.locator(".sample-frame winui-command-bar").first();
  await expect(bar.locator(":scope > winui-app-bar-button:not([slot])")).toHaveCount(3);
  await expect(bar.locator(".more")).toBeVisible();
  await bar.locator(".more").click();
  await expect(bar.locator("winui-command-bar-flyout winui-app-bar-button")).toContainText(
    "Settings",
  );
});
