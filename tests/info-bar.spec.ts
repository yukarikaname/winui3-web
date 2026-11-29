import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, width: string) {
  await page.evaluate((size) => {
    document.querySelector("#probe")?.remove();
    const bar = document.createElement("winui-info-bar");
    bar.id = "probe";
    bar.style.width = size;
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
