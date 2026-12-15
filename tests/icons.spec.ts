import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const symbols = JSON.parse(
  fs.readFileSync(fileURLToPath(new URL("../tools/symbols.json", import.meta.url)), "utf8"),
) as Record<string, number>;

async function mount(page: Page, tag: string, props: Record<string, string>) {
  await page.evaluate(
    ({ tag, props }) => {
      document.querySelector("#probe")?.remove();
      const el = document.createElement(tag);
      el.id = "probe";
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
  });
  await page.waitForTimeout(50);
}

test("the built-in table is one registry with the same drawing", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  const entries = await page.evaluate(async () => {
    const { iconPaths, iconMarkup } = await import("/src/internal/icons.ts");
    const names = Object.keys(iconPaths);
    return {
      count: names.length,
      all: names.every((name) => iconMarkup(name).includes("viewBox=")),
      empty: iconMarkup("missing") === "",
      same: iconMarkup("Home") === iconMarkup("Home"),
      known: ["Home", "Clock", "Find", "Shuffle"].every((name) => iconMarkup(name).length > 0),
    };
  });
  expect(entries.count).toBeGreaterThan(30);
  expect(entries).toMatchObject({ all: true, empty: true, same: true, known: true });
});

test("glyphs follow the control font size where WinUI sizes the FontIcon", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await mount(page, "winui-calendar-view", { value: "2026-11-15" });
  const calendar = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const svg = host.shadowRoot.querySelector(".nav svg") as SVGSVGElement;
    return {
      font: getComputedStyle(host.shadowRoot.querySelector(".nav")!).fontSize,
      width: svg.getBoundingClientRect().width,
    };
  });
  expect(calendar).toEqual({ font: "12px", width: 12 });

  await mount(page, "winui-info-bar", { "is-open": "", heading: "H" });
  const info = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    return (host.shadowRoot.querySelector(".close svg") as SVGSVGElement).getBoundingClientRect()
      .width;
  });
  // InfoBarCloseButtonGlyphSize is 16.
  expect(info).toBe(16);
});

test("winui-icon uses the built-in table when no font set is named", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await mount(page, "winui-icon", { name: "Copy", size: "16" });
  const icon = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    return {
      path: host.shadowRoot.querySelector(".icon svg path")?.getAttribute("d")?.length ?? 0,
      width: host.getBoundingClientRect().width,
    };
  });
  expect(icon.path).toBeGreaterThan(10);
  expect(icon.width).toBe(16);
});

test("every WinUI Symbol name is in the compiled table", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  // icon.cpp maps Target to F5F0, a codepoint the font does not draw; everything else
  // has a glyph in the generated set.
  const missing = await page.evaluate(
    async (names) => {
      const { iconMarkup } = await import("/src/internal/icons.ts");
      return names.filter((name) => iconMarkup(name).length === 0);
    },
    Object.keys(symbols).filter((name) => name !== "Target"),
  );
  expect(Object.keys(symbols).length).toBeGreaterThan(190);
  expect(missing).toEqual([]);
});
