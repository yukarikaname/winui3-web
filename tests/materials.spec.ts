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

const style = (page: Page, selector: string, prop: string, pseudo = "") =>
  page.evaluate(
    ({ selector, prop, pseudo }) => {
      const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
      const element = selector ? host.shadowRoot.querySelector(selector) : host;
      return element ? getComputedStyle(element, pseudo || undefined).getPropertyValue(prop) : null;
    },
    { selector, prop, pseudo },
  );

test("floating surfaces keep their acrylic layer and overlay radius", async ({ page }) => {
  for (const [tag, selector, hidden] of [
    ["winui-flyout", "", false],
    ["winui-menu-flyout", "", true],
    ["winui-combo-box", ".list", false],
  ] as const) {
    if (tag === "winui-combo-box") {
      await mount(
        page,
        tag,
        { placeholder: "Pick" },
        '<winui-combo-box-item value="a">A</winui-combo-box-item>',
      );
      await page.locator("#probe button").click();
      await page.waitForTimeout(250);
    } else {
      await mount(page, tag, {}, "Body");
      if (hidden)
        await page.evaluate(() => document.querySelector("#probe")!.removeAttribute("hidden"));
      await page.waitForTimeout(250);
    }
    expect(await style(page, selector, "border-radius"), tag).toBe("8px");
    expect(await style(page, selector, "box-shadow"), tag).not.toBe("none");
    expect(await style(page, selector, "backdrop-filter"), tag).toContain("blur(30px)");
    expect(await style(page, selector, "background-color"), tag).not.toBe("rgba(0, 0, 0, 0)");
  }
});

test("solid surfaces use their source fills", async ({ page }) => {
  await mount(page, "winui-content-dialog", { heading: "Dialog" });
  await page.evaluate(() => document.querySelector("#probe")!.removeAttribute("hidden"));
  await page.waitForTimeout(50);
  expect(await style(page, ".surface", "background-color")).toBe("rgb(243, 243, 243)");

  await mount(page, "winui-teaching-tip", { "is-open": "", heading: "Tip" });
  await page.waitForTimeout(50);
  expect(await style(page, "", "background-color")).toBe("rgb(249, 249, 249)");

  await mount(page, "winui-tooltip", { text: "Hint" }, "Target");
  await page.hover("#probe");
  await page.waitForTimeout(50);
  const tip = await style(page, ".tip", "background-color");
  expect(tip).not.toBe("rgba(0, 0, 0, 0)");
  expect(await style(page, ".tip", "backdrop-filter")).toContain("blur(30px)");
});

test("the compact navigation flyout is in-app acrylic", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 800 });
  await page.goto("/index.html?w=800&h=720&theme=light");
  await page.waitForFunction(() => customElements.get("winui-tile") !== undefined);
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    const design = [...document.querySelectorAll("winui-navigation-item")].find(
      (item) => (item as HTMLElement & { value: string }).value === "DesignItem",
    ) as HTMLElement & { shadowRoot: ShadowRoot };
    design.shadowRoot.querySelector<HTMLButtonElement>("button")!.click();
  });
  await page.waitForSelector("[data-nav-flyout]");
  const info = await page.evaluate(() => {
    const flyout = document.querySelector("[data-nav-flyout]") as HTMLElement;
    const before = getComputedStyle(flyout, "::before");
    const after = getComputedStyle(flyout, "::after");
    return {
      className: flyout.className,
      blur: getComputedStyle(flyout).backdropFilter,
      blend: after.mixBlendMode,
      luminosity: after.opacity,
      tint: after.backgroundColor,
    };
  });
  expect(info.className).toBe("winui-acrylic-inapp");
  expect(info.blur).toContain("blur(30px)");
  expect(info.blend).toBe("luminosity");
  expect(info.luminosity).toBe("0.85");
});

test("the navigation pane uses the in-app fallback in both themes", async ({ page }) => {
  await mount(page, "winui-navigation-view");
  const pane = () => style(page, "nav", "background-color");
  expect(await pane()).toBe("rgb(249, 249, 249)");
  await page.evaluate(() => {
    document.documentElement.dataset.theme = "dark";
  });
  await page.waitForTimeout(50);
  expect(await pane()).toBe("rgb(44, 44, 44)");
});

test("a tooltip hint is a padded box, not the text bounds", async ({ page }) => {
  await mount(page, "winui-tooltip", { text: "Hi" }, "Target");
  await page.hover("#probe");
  await page.waitForTimeout(50);
  const values = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const tip = host.shadowRoot.querySelector(".tip") as HTMLElement;
    const range = document.createRange();
    range.selectNodeContents(tip);
    const text = range.getBoundingClientRect();
    const box = tip.getBoundingClientRect();
    const style = getComputedStyle(tip);
    return {
      text: [text.width, text.height],
      box: [box.width, box.height],
      padding: [
        parseFloat(style.paddingLeft) + parseFloat(style.paddingRight),
        parseFloat(style.paddingTop) + parseFloat(style.paddingBottom),
      ],
      border: parseFloat(style.borderLeftWidth) + parseFloat(style.borderRightWidth),
    };
  });
  expect(values.box[0]).toBeGreaterThanOrEqual(values.text[0] + values.padding[0] - 1);
  expect(values.box[1]).toBeGreaterThanOrEqual(values.text[1] + values.padding[1] - 1);
  expect(values.border).toBe(2);
});
