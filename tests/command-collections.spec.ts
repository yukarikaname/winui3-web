import { test, expect } from "@playwright/test";

const command = (label: string, secondary = false) => {
  const item = document.createElement("winui-app-bar-button");
  item.setAttribute("label", label);
  if (secondary) item.setAttribute("slot", "secondary");
  return item;
};

test("CommandBar accepts primaryCommands and secondaryCommands collections", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const make = (label: string, secondary = false) => {
      const item = document.createElement("winui-app-bar-button");
      item.setAttribute("label", label);
      if (secondary) item.setAttribute("slot", "secondary");
      return item;
    };
    const bar = document.createElement("winui-command-bar") as any;
    bar.id = "probe";
    document.body.append(bar);
    bar.primaryCommands = [make("Add"), make("Edit")];
    bar.secondaryCommands = [make("Settings", true)];
    await bar.updateComplete;
  });
  expect(await page.locator("#probe").evaluate((el: any) => el.primaryCommands.length)).toBe(2);
  expect(await page.locator("#probe").evaluate((el: any) => el.secondaryCommands.length)).toBe(1);
  await page.locator("#probe .more").click();
  await expect(page.locator("#probe winui-command-bar-flyout")).toContainText("Settings");
  await page.locator("#probe").evaluate(async (el: any) => {
    el.secondaryCommands = [];
    await el.updateComplete;
  });
  await expect(page.locator("#probe .more")).toHaveCount(0);
});

test("CommandBarFlyout renders primary commands and secondary overflow", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const make = (label: string, secondary = false) => {
      const item = document.createElement("winui-app-bar-button");
      item.setAttribute("label", label);
      if (secondary) item.setAttribute("slot", "secondary");
      return item;
    };
    const flyout = document.createElement("winui-command-bar-flyout") as any;
    flyout.id = "probe";
    flyout.hidden = false;
    document.body.append(flyout);
    flyout.primaryCommands = [make("Share"), make("Save")];
    flyout.secondaryCommands = [make("Resize", true), make("Move", true)];
    await flyout.updateComplete;
  });
  expect(await page.locator("#probe").evaluate((el: any) => el.primaryCommands.length)).toBe(2);
  expect(await page.locator("#probe").evaluate((el: any) => el.secondaryCommands.length)).toBe(2);
  /* The flyout renders its own bar (CommandBarFlyout_themeresources.xaml:1023-1060); the
     ellipsis lives in its shadow root, which Playwright's CSS engine pierces. */
  await expect(page.locator("#probe .more")).toBeVisible();
  await page.locator("#probe .more").click();
  await expect(page.locator("#probe winui-command-bar-flyout")).toContainText("Resize");
  await expect(page.locator("#probe winui-command-bar-flyout")).toContainText("Move");
});

test("the Gallery preserves the CommandBarFlyout key", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=CommandBarFlyout");
  await expect(page.locator(".sample-frame winui-command-bar-flyout").first()).toHaveAttribute(
    "key",
    "CommandBarFlyout1",
  );
});
