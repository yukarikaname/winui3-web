import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, width: string) {
  await page.evaluate((size) => {
    document.querySelector("#probe")?.remove();
    const bar = document.createElement("winui-info-bar");
    bar.id = "probe";
    bar.style.width = size;
    bar.setAttribute("is-open", "");
    bar.setAttribute("heading", "Title");
    bar.setAttribute("message", "A message that needs room");
    document.body.append(bar);
  }, width);
  await page.evaluate(async () => {
    const bar = document.querySelector("#probe") as HTMLElement & {
      updateComplete: Promise<unknown>;
    };
    await bar.updateComplete;
  });
  await page.waitForTimeout(50);
}

const layout = (page: Page) =>
  page.evaluate(() => {
    const bar = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const title = bar.shadowRoot.querySelector(".title")!.getBoundingClientRect();
    const message = bar.shadowRoot.querySelector(".message")!.getBoundingClientRect();
    return {
      inline: Math.abs(title.top - message.top) < 2,
      gap: Math.round(message.left - title.right),
      rowGap: Math.round(message.top - title.bottom),
      messageLeft: Math.round(message.left - title.left),
    };
  });

test("info bar puts title and message on one line while they fit", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await mount(page, "520px");
  const wide = await layout(page);
  expect(wide.inline).toBe(true);
  expect(wide.gap).toBe(12);
});

test("info bar stacks them once the message no longer fits", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await mount(page, "220px");
  const narrow = await layout(page);
  expect(narrow.inline).toBe(false);
  expect(narrow.rowGap).toBe(4);
  expect(narrow.messageLeft).toBe(0);
});

test("IsOpen defaults to collapsed and can reopen without losing content", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const bar = document.createElement("winui-info-bar") as any;
    bar.id = "probe";
    bar.heading = "Title";
    bar.message = "Message";
    document.body.append(bar);
    await bar.updateComplete;
  });
  await expect(page.locator("#probe")).toBeHidden();
  await page.locator("#probe").evaluate(async (bar: any) => {
    bar.isOpen = true;
    await bar.updateComplete;
  });
  await expect(page.locator("#probe")).toBeVisible();
  await expect(page.locator("#probe .title")).toHaveText("Title");
  await page.locator("#probe .close").click();
  await expect(page.locator("#probe")).toBeHidden();
  expect(await page.locator("#probe").evaluate((bar: any) => bar.isOpen)).toBe(false);
  await page.locator("#probe").evaluate(async (bar: any) => {
    bar.isOpen = true;
    await bar.updateComplete;
  });
  await expect(page.locator("#probe .message")).toHaveText("Message");
});

test("IsIconVisible and IconSource select the collapsed, standard or user icon", async ({
  page,
}) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const bar = document.createElement("winui-info-bar") as any;
    bar.id = "probe";
    bar.isOpen = true;
    document.body.append(bar);
    await bar.updateComplete;
  });
  const standard = await page.locator("#probe span.icon").innerHTML();
  await page.locator("#probe").evaluate(async (bar: any) => {
    bar.iconSource = "Lightbulb";
    await bar.updateComplete;
  });
  expect(await page.locator("#probe span.icon").innerHTML()).not.toBe(standard);
  await page.locator("#probe").evaluate(async (bar: any) => {
    bar.setAttribute("is-icon-visible", "false");
    await bar.updateComplete;
  });
  await expect(page.locator("#probe span.icon")).toHaveCount(0);
});

test("ActionButton participates in the InfoBarPanel content", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const bar = document.createElement("winui-info-bar") as any;
    bar.id = "probe";
    bar.isOpen = true;
    bar.heading = "Title";
    const button = document.createElement("winui-button");
    button.textContent = "Action";
    button.addEventListener("click", () => button.setAttribute("data-invoked", ""));
    bar.actionButton = button;
    document.body.append(bar);
    await bar.updateComplete;
  });
  const action = page.locator("#probe .action winui-button");
  await expect(action).toBeVisible();
  await action.click();
  await expect(action).toHaveAttribute("data-invoked", "");
});

test("the Gallery maps Title, Message and IsOpen", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=InfoBar");
  const bar = page.locator(".sample-frame winui-info-bar").first();
  await expect(bar).toBeVisible();
  await expect(bar.locator(".title")).toHaveText("Title");
  await expect(bar.locator(".message")).toContainText("Essential app message");
});
