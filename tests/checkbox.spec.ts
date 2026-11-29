import { test, expect } from "@playwright/test";

async function mount(page: import("@playwright/test").Page, props: Record<string, string>) {
  await page.evaluate((props) => {
    document.querySelector("#probe")?.remove();
    const el = document.createElement("winui-checkbox");
    el.id = "probe";
    el.textContent = "Check";
    for (const [name, value] of Object.entries(props)) el.setAttribute(name, value);
    document.body.append(el);
  }, props);
  await page.evaluate(async () => {
    const el = document.querySelector("#probe") as HTMLElement & {
      updateComplete: Promise<unknown>;
    };
    await el.updateComplete;
  });
}

test("the box takes CheckBoxSize on ControlCornerRadius", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await mount(page, {});
  const box = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const element = host.shadowRoot.querySelector(".box") as HTMLElement;
    return {
      radius: getComputedStyle(element).borderRadius,
      height: getComputedStyle(host).minHeight,
    };
  });
  expect(box).toEqual({ radius: "4px", height: "32px" });
});

test("the indeterminate mark is the DashKey glyph", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await mount(page, { indeterminate: "" });
  const dash = await page.evaluate(async () => {
    const { iconMarkup } = await import("/src/internal/icons.ts");
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const svg = host.shadowRoot.querySelector(".dash svg") as SVGElement;
    const expected = new DOMParser().parseFromString(iconMarkup("DashKey"), "image/svg+xml");
    return {
      drawn: svg.querySelector("path")?.getAttribute("d") ?? "",
      expected: expected.querySelector("path")?.getAttribute("d") ?? "",
    };
  });
  expect(dash.drawn.length).toBeGreaterThan(10);
  expect(dash.drawn).toBe(dash.expected);
});
