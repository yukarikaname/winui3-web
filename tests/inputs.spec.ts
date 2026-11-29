import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, tag: string, props: Record<string, string> = {}) {
  await page.goto("/tests/fixture.html");
  await page.evaluate(
    ({ tag, props }) => {
      const el = document.createElement(tag);
      el.id = "probe";
      el.style.width = "240px";
      for (const [name, value] of Object.entries(props)) el.setAttribute(name, value);
      document.body.append(el);
    },
    { tag, props },
  );
  await page.evaluate(async () => {
    const el = document.querySelector("#probe") as HTMLElement & {
      updateComplete?: Promise<unknown>;
    };
    if (el.updateComplete) await el.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
  });
}

type Box = { left: number; right: number; top: number; bottom: number };

const boxes = (page: Page) =>
  page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const root = host.shadowRoot.querySelector(".root, .field") as HTMLElement | null;
    if (!root) return null;
    const rect = (selector: string) => {
      const element = host.shadowRoot.querySelector(selector) as HTMLElement | null;
      if (!element) return null;
      const value = element.getBoundingClientRect();
      return { left: value.left, right: value.right, top: value.top, bottom: value.bottom };
    };
    const hostRect = host.getBoundingClientRect();
    return {
      host: {
        left: hostRect.left,
        right: hostRect.right,
        top: hostRect.top,
        bottom: hostRect.bottom,
      } as Box,
      root: rect(".root, .field")! as Box,
      input: rect("input") as Box | null,
      leading: rect(".leading, .query") as Box | null,
      trailing: rect(".reveal, .actions, .spin") as Box | null,
    };
  });

const inside = (child: Box | null, parent: Box) =>
  !child ||
  (child.left >= parent.left - 1 &&
    child.right <= parent.right + 1 &&
    child.top >= parent.top - 1 &&
    child.bottom <= parent.bottom + 1);

for (const [tag, props] of [
  ["winui-text-box", { placeholder: "Search", "leading-icon": "search" }],
  ["winui-text-box", { value: "A very long value that keeps the field at its width" }],
  ["winui-password-box", { placeholder: "Password", "reveal-mode": "button" }],
  ["winui-auto-suggest-box", { placeholder: "Search", "query-icon": "search" }],
  ["winui-number-box", { value: "123456789" }],
] as const) {
  test(
    tag +
      " " +
      (props.value ? "value" : props.placeholder) +
      " keeps its children inside the field",
    async ({ page }) => {
      await mount(page, tag, props as Record<string, string>);
      const value = await boxes(page);
      expect(value, tag).not.toBeNull();
      expect(inside(value!.input, value!.root), "input").toBe(true);
      expect(inside(value!.leading, value!.root), "leading").toBe(true);
      expect(inside(value!.trailing, value!.root), "trailing").toBe(true);
      expect(value!.root.right).toBeLessThanOrEqual(value!.host.right + 1);
    },
  );
}
