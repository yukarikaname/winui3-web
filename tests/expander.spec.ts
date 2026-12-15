import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, props: Record<string, string>, text = "") {
  await page.evaluate(
    ({ props, text }) => {
      document.querySelector("#probe")?.remove();
      const el = document.createElement("winui-expander");
      el.id = "probe";
      for (const [name, value] of Object.entries(props)) el.setAttribute(name, value);
      el.textContent = text;
      document.body.append(el);
    },
    { props, text },
  );
  await page.evaluate(async () => {
    const el = document.querySelector("#probe") as HTMLElement & {
      updateComplete: Promise<unknown>;
    };
    await el.updateComplete;
  });
  await page.waitForTimeout(50);
}

const styles = (page: Page) =>
  page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const header = host.shadowRoot.querySelector(".header") as HTMLElement;
    const content = host.shadowRoot.querySelector(".content") as HTMLElement;
    return {
      header: getComputedStyle(header).borderRadius,
      headerBackground: getComputedStyle(header).backgroundColor,
      content: getComputedStyle(content).borderRadius,
      contentTop: getComputedStyle(content).borderTopWidth,
      contentBottom: getComputedStyle(content).borderBottomWidth,
      minHeight: getComputedStyle(content).minHeight,
      order: Math.round(content.getBoundingClientRect().top - header.getBoundingClientRect().top),
      chevron: getComputedStyle(host.shadowRoot.querySelector(".chevron")!).transform,
    };
  });

test("expander rounded corners follow ExpandDirection", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await mount(page, { heading: "More", expanded: "" }, "Body");
  await page.waitForTimeout(400);
  const down = await styles(page);
  expect(down.header).toBe("4px 4px 0px 0px");
  expect(down.content).toBe("0px 0px 4px 4px");
  expect(down.contentTop).toBe("1px");
  expect(down.contentBottom).toBe("0px");
  expect(down.minHeight).toBe("48px");

  await mount(page, { heading: "More", expanded: "", "expand-direction": "Up" }, "Body");
  await page.waitForTimeout(400);
  const up = await styles(page);
  // ExpandUp puts the content in Grid.Row 0 and rounds the opposite corners.
  expect(up.order).toBeLessThan(0);
  expect(up.header).toBe("0px 0px 4px 4px");
  expect(up.content).toBe("4px 4px 0px 0px");
  expect(up.contentTop).toBe("0px");
  expect(up.contentBottom).toBe("1px");
  expect(up.chevron).toBe("none");
});

test("the chevron flips for Up and only the chevron tints on hover", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await mount(page, { heading: "More", "expand-direction": "Up" }, "Body");
  const collapsed = await styles(page);
  expect(collapsed.chevron).toContain("matrix(-1");

  const read = () =>
    page.evaluate(() => {
      const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
      return {
        header: getComputedStyle(host.shadowRoot.querySelector(".header")!).backgroundColor,
        chevron: getComputedStyle(host.shadowRoot.querySelector(".chevron")!).backgroundColor,
      };
    });
  const rest = await read();
  await page.locator("#probe .header").hover();
  await page.waitForTimeout(200);
  const hovered = await read();
  // ExpanderHeaderBackground does not change; only ExpanderChevronPointerOverBackground does.
  expect(hovered.header).toBe(rest.header);
  expect(rest.chevron).toBe("rgba(0, 0, 0, 0)");
  expect(hovered.chevron).not.toBe("rgba(0, 0, 0, 0)");
});

test("ExpandUp slides the content from below", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await mount(page, { heading: "More", "expand-direction": "Up" }, "Body");
  await page.locator("#probe .header").click();
  await page.waitForTimeout(30);
  const first = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const content = host.shadowRoot.querySelector(".content") as HTMLElement;
    const animation = content.getAnimations()[0];
    const frames = (animation.effect as KeyframeEffect).getKeyframes();
    return { transform: frames[0].transform, duration: animation.effect?.getTiming().duration };
  });
  expect(first.duration).toBe(333);
  expect(String(first.transform)).toMatch(/translateY\(\d+(\.\d+)?px\)/);
  expect(String(first.transform)).not.toContain("-");
});

test("IsExpanded aliases the state that drives the template animation", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await mount(page, { heading: "More", "is-expanded": "" }, "Body");
  expect(await page.locator("#probe").evaluate((el: any) => el.isExpanded)).toBe(true);
  await expect(page.locator("#probe")).toHaveAttribute("expanded", "");
  await page.locator("#probe .header").click();
  expect(await page.locator("#probe").evaluate((el: any) => el.isExpanded)).toBe(false);
  await page.locator("#probe").evaluate(async (el: any) => {
    el.isExpanded = true;
    await el.updateComplete;
  });
  await expect(page.locator("#probe")).toHaveAttribute("expanded", "");
  await expect(page.locator("#probe .header")).toHaveAttribute("aria-expanded", "true");
});

test("HorizontalContentAlignment changes the content presenter's cross axis", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await mount(page, {
    heading: "More",
    "is-expanded": "",
    "horizontal-content-alignment": "Center",
  });
  expect(
    await page.locator("#probe .content").evaluate((el) => getComputedStyle(el).alignItems),
  ).toBe("center");
  for (const [value, expected] of [
    ["Left", ["flex-start", "flow-start"]],
    ["Right", ["flex-end", "flow-end"]],
    ["Stretch", ["stretch"]],
  ]) {
    await page.locator("#probe").evaluate(async (el: any, value) => {
      el.horizontalContentAlignment = value;
      await el.updateComplete;
    }, value);
    expect(expected).toContain(
      await page.locator("#probe .content").evaluate((el) => getComputedStyle(el).alignItems),
    );
  }
});

test("the Gallery renders simple and custom Expander content", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=Expander");
  const first = page.locator(".sample-frame winui-expander").first();
  await expect(first).toHaveAttribute("heading", "This text is in the header");
  await expect(first).toHaveAttribute("is-expanded", "false");
  await expect(first.locator("span:not([slot])").first()).toHaveText("This is in the content");

  const custom = page
    .locator('.sample-frame winui-expander[horizontal-content-alignment="left"]')
    .first();
  const header = custom.locator('[slot="header"]');
  await expect(header).toContainText("This text is centered");
  expect(await header.evaluate((el) => getComputedStyle(el).justifySelf)).toBe("center");
  await expect(custom).toContainText("And this text is left aligned");
});
