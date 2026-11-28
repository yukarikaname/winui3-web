import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, tag: string, props: Record<string, string> = {}, text = "") {
  await page.goto("/tests/fixture.html");
  await page.evaluate(
    ({ tag, props, text }) => {
      const el = document.createElement(tag);
      el.id = "probe";
      for (const [name, value] of Object.entries(props)) el.setAttribute(name, value);
      if (text) el.textContent = text;
      document.body.append(el);
    },
    { tag, props, text },
  );
  await page.evaluate(async () => {
    const el = document.querySelector("#probe") as HTMLElement & {
      updateComplete?: Promise<unknown>;
    };
    if (el.updateComplete) await el.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
  });
}

async function style(page: Page, selector: string | null, prop: string) {
  return page.evaluate(
    ({ selector, prop }) => {
      const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
      const el = selector ? host.shadowRoot.querySelector(selector) : host;
      return el ? getComputedStyle(el).getPropertyValue(prop) : null;
    },
    { selector, prop },
  );
}

test("text block applies the sample text properties", async ({ page }) => {
  await mount(
    page,
    "winui-text-block",
    {
      "character-spacing": "200",
      "font-family": "Consolas",
      "font-size": "16",
      "font-style": "italic",
      "font-weight": "bold",
      "heading-level": "2",
      "is-text-selection-enabled": "",
      "selection-highlight-color": "DarkOrange",
      "text-alignment": "2",
      "text-wrapping": "1",
    },
    "Text",
  );

  expect(await style(page, null, "letter-spacing")).toBe("3.2px");
  expect(await style(page, null, "font-family")).toContain("Consolas");
  expect(await style(page, null, "font-size")).toBe("16px");
  expect(await style(page, null, "font-style")).toBe("italic");
  expect(await style(page, null, "font-weight")).toBe("700");
  expect(await style(page, null, "text-align")).toBe("end");
  expect(await style(page, null, "white-space")).toBe("nowrap");
  expect(await style(page, null, "user-select")).toBe("text");
  expect(await page.getAttribute("#probe", "role")).toBe("heading");
  expect(await page.getAttribute("#probe", "aria-level")).toBe("2");
  expect(
    await page.evaluate(() =>
      getComputedStyle(document.querySelector("#probe")!)
        .getPropertyValue("--winui-selection")
        .trim(),
    ),
  ).toBe("DarkOrange");
  expect(
    await page.evaluate(() => {
      const el = document.querySelector("#probe") as HTMLElement & { inlines: string };
      el.inlines = "Run";
      return el.inlines;
    }),
  ).toBe("Run");
});

test("rich text block applies selection,wrapping and blocks", async ({ page }) => {
  await mount(
    page,
    "winui-rich-text-block",
    {
      "is-text-selection-enabled": "",
      "selection-highlight-color": "Green",
      "text-alignment": "3",
      "text-wrapping": "2",
    },
    "Text",
  );

  expect(await style(page, null, "text-align")).toBe("justify");
  expect(await style(page, null, "white-space")).toBe("normal");
  expect(await style(page, null, "user-select")).toBe("text");
  expect(
    await page.evaluate(() =>
      getComputedStyle(document.querySelector("#probe")!)
        .getPropertyValue("--winui-selection")
        .trim(),
    ),
  ).toBe("Green");
  expect(
    await page.evaluate(() => {
      const el = document.querySelector("#probe") as HTMLElement & { blocks: string };
      el.blocks = "Paragraph";
      return el.blocks;
    }),
  ).toBe("Paragraph");
});

test("grid view reads its sample properties and raises item-click", async ({ page }) => {
  await mount(page, "winui-grid-view", {
    "flow-direction": "right-to-left",
    "group-style": "group",
    "is-horizontal-scroll-chaining-enabled": "",
    "is-item-click-enabled": "",
    "item-container-style": "container",
    "item-template": "template",
    "items-panel": "panel",
    "selection-mode": "multiple",
  });

  expect(await style(page, null, "direction")).toBe("rtl");
  expect(await page.getAttribute("#probe", "aria-multiselectable")).toBe("true");
  expect(
    await page.evaluate(() => {
      const el = document.querySelector("#probe") as HTMLElement & Record<string, string>;
      return {
        groupStyle: el.groupStyle,
        itemContainerStyle: el.itemContainerStyle,
        itemTemplate: el.itemTemplate,
        itemsPanel: el.itemsPanel,
        selectionMode: el.selectionMode,
      };
    }),
  ).toEqual({
    groupStyle: "group",
    itemContainerStyle: "container",
    itemTemplate: "template",
    itemsPanel: "panel",
    selectionMode: "multiple",
  });

  await page.evaluate(() => {
    const host = document.querySelector("#probe")!;
    host.addEventListener(
      "item-click",
      () => ((window as never as { clicked: boolean }).clicked = true),
    );
    const item = document.createElement("winui-list-view-item");
    item.id = "grid-item";
    item.textContent = "Item";
    host.append(item);
  });
  await page.locator("#grid-item").click();
  expect(await page.evaluate(() => (window as never as { clicked: boolean }).clicked)).toBe(true);
});
