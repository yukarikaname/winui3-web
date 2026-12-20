import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, tag: string, props: Record<string, string> = {}, html = "") {
  await page.goto("/tests/fixture.html");
  await page.evaluate(
    ({ tag, props, html }) => {
      const el = document.createElement(tag);
      el.id = "probe";
      for (const [name, value] of Object.entries(props)) el.setAttribute(name, value);
      if (html) el.innerHTML = html;
      document.body.append(el);
    },
    { tag, props, html },
  );
  await page.evaluate(async () => {
    const el = document.querySelector("#probe") as HTMLElement & {
      updateComplete?: Promise<unknown>;
    };
    if (el.updateComplete) await el.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
  });
}

type Box = {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
};

async function box(page: Page, selector: string): Promise<Box | null> {
  return page.evaluate((selector) => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const el = host.shadowRoot.querySelector(selector) as HTMLElement | null;
    if (!el || el.hidden) return null;
    const rect = el.getBoundingClientRect();
    return {
      left: rect.left,
      top: rect.top,
      right: rect.right,
      bottom: rect.bottom,
      width: rect.width,
      height: rect.height,
    };
  }, selector);
}

const inside = (rect: Box, width: number, height: number) =>
  rect.left >= -1 && rect.top >= -1 && rect.right <= width + 1 && rect.bottom <= height + 1;

test("popups stay inside the viewport and keep their surface radius", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 700 });
  const viewport = { width: 1000, height: 700 };

  await mount(page, "winui-content-dialog", { heading: "Delete?" }, "Body");
  await page.evaluate(() => document.querySelector("#probe")!.removeAttribute("hidden"));
  await page.waitForTimeout(350);
  let surface = await box(page, ".surface");
  expect(surface && inside(surface, viewport.width, viewport.height)).toBe(true);
  expect(
    await page.evaluate(
      () =>
        getComputedStyle(
          (document.querySelector("#probe") as any).shadowRoot.querySelector(".surface"),
        ).borderRadius,
    ),
  ).toBe("8px");

  await mount(page, "winui-teaching-tip", { "is-open": "", heading: "Tip", subtitle: "Body" });
  await page.waitForTimeout(350);
  surface = await box(page, ".head");
  expect(surface && inside(surface, viewport.width, viewport.height)).toBe(true);

  await mount(page, "winui-tooltip", { text: "Hint" }, "Target");
  await page.hover("#probe");
  await page.waitForTimeout(350);
  const tip = await box(page, ".tip");
  const host = await page.evaluate(() => {
    const rect = document.querySelector("#probe")!.getBoundingClientRect();
    return { top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right };
  });
  expect(tip && inside(tip, viewport.width, viewport.height)).toBe(true);
  expect(tip!.bottom <= host.top + 1 || tip!.top >= host.bottom - 1).toBe(true);

  await mount(
    page,
    "winui-combo-box",
    { placeholder: "Pick" },
    '<winui-combo-box-item value="a">A</winui-combo-box-item><winui-combo-box-item value="b">B</winui-combo-box-item>',
  );
  await page.locator("#probe button").click();
  await page.waitForTimeout(350);
  const list = await box(page, ".list");
  expect(list && inside(list, viewport.width, viewport.height)).toBe(true);
});

test("the Gallery's popup page opens, offsets and closes its popup", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=Popup");
  const popup = page.locator('[data-x-name="StandardPopup"]');
  // The page's NumberBox seeds HorizontalOffset; the element places itself there.
  await expect(popup).toHaveJSProperty("horizontalOffset", 200);
  await expect(popup).toBeHidden();

  const example = page.locator(".x-example").filter({ has: popup }).first();
  await example.locator("winui-button", { hasText: "Show Popup" }).click();
  await expect(popup).toBeVisible();

  const horizontal = page.locator('[data-x-name="HorizontalOffset"] input');
  await horizontal.fill("320");
  await horizontal.press("Enter");
  await expect(popup).toHaveCSS("left", "320px");

  await popup.locator("winui-button", { hasText: "Close" }).click();
  await expect(popup).toBeHidden();
});
