import { test, expect } from "@playwright/test";

test("AppBarButton executes Command with its parameter and observes canExecute", async ({
  page,
}) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const el = document.createElement("winui-app-bar-button") as any;
    el.id = "probe";
    const listeners: (() => void)[] = [];
    const command = {
      allowed: false,
      calls: [] as unknown[],
      execute(parameter: unknown) {
        this.calls.push(parameter);
      },
      canExecute() {
        return this.allowed;
      },
      addEventListener(_type: string, listener: () => void) {
        listeners.push(listener);
      },
      removeEventListener() {},
    };
    el.command = command;
    el.commandParameter = { id: 7 };
    document.body.append(el);
    await el.updateComplete;
    (window as any).command = command;
    (window as any).allowCommand = () => {
      command.allowed = true;
      listeners.forEach((fn) => fn());
    };
  });
  await expect(page.locator("#probe button")).toBeDisabled();
  await page.evaluate(async () => {
    (window as any).allowCommand();
    await (document.querySelector("#probe") as any).updateComplete;
  });
  await expect(page.locator("#probe button")).toBeEnabled();
  await page.locator("#probe button").click();
  expect(await page.evaluate(() => (window as any).command.calls)).toEqual([{ id: 7 }]);
});

test("AppBarButton opens its Flyout and still raises invoke", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const button = document.createElement("winui-app-bar-button") as any;
    button.id = "probe";
    const flyout = document.createElement("winui-command-bar-flyout") as any;
    flyout.id = "flyout";
    button.flyout = flyout;
    button.addEventListener("invoke", () => button.setAttribute("data-invoked", ""));
    document.body.append(button, flyout);
    await button.updateComplete;
  });
  await page.locator("#probe button").click();
  await expect(page.locator("#flyout")).toBeVisible();
  await expect(page.locator("#probe")).toHaveAttribute("data-invoked", "");
});

test("IsCompact aliases the existing compact layout", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const el = document.createElement("winui-app-bar-button") as any;
    el.id = "probe";
    el.label = "Command";
    el.setAttribute("is-compact", "");
    document.body.append(el);
    await el.updateComplete;
  });
  expect(await page.locator("#probe").evaluate((el: any) => el.isCompact)).toBe(true);
  await expect(page.locator("#probe")).toHaveAttribute("compact", "");
  await expect(page.locator("#probe .label")).toBeHidden();
});
