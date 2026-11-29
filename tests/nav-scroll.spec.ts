import { test, expect } from "@playwright/test";

test("a pane with more items than height scrolls", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const nav = document.createElement("winui-navigation-view") as HTMLElement & {
      id: string;
      open: boolean;
      updateComplete: Promise<unknown>;
    };
    nav.id = "probe";
    nav.open = true;
    nav.style.height = "300px";
    nav.innerHTML = Array.from(
      { length: 30 },
      (_, index) =>
        '<winui-navigation-item value="item' +
        index +
        '">Item ' +
        index +
        "</winui-navigation-item>",
    ).join("");
    document.body.append(nav);
    await nav.updateComplete;
  });
  const result = await page.evaluate(() => {
    const nav = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const scroller = nav.shadowRoot.querySelector("nav") as HTMLElement;
    return {
      overflow: getComputedStyle(scroller).overflowY,
      scrollable: scroller.scrollHeight > scroller.clientHeight,
      before: scroller.scrollTop,
    };
  });
  expect(result.overflow).toBe("auto");
  expect(result.scrollable).toBe(true);

  const after = await page.evaluate(() => {
    const nav = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const scroller = nav.shadowRoot.querySelector("nav") as HTMLElement;
    scroller.scrollTop = 200;
    return scroller.scrollTop;
  });
  expect(after).toBeGreaterThan(0);
});

test("the footer row stays visible while the list scrolls", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const nav = document.createElement("winui-navigation-view") as HTMLElement & {
      id: string;
      open: boolean;
      updateComplete: Promise<unknown>;
    };
    nav.id = "probe";
    nav.open = true;
    nav.style.height = "300px";
    nav.innerHTML =
      Array.from(
        { length: 22 },
        (_, index) =>
          '<winui-navigation-item value="item' +
          index +
          '">Item ' +
          index +
          "</winui-navigation-item>",
      ).join("") +
      '<winui-navigation-item value="settings" footer>Settings</winui-navigation-item>';
    document.body.append(nav);
    await nav.updateComplete;
  });
  const result = await page.evaluate(() => {
    const nav = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const scroller = nav.shadowRoot.querySelector("nav") as HTMLElement;
    const footer = nav.querySelector('[value="settings"]') as HTMLElement;
    scroller.scrollTop = scroller.scrollHeight;
    const box = footer.getBoundingClientRect();
    const pane = scroller.getBoundingClientRect();
    return {
      below: Math.round(pane.bottom - box.bottom),
      inside: box.top >= pane.top - 1,
      sticky: getComputedStyle(footer).position,
    };
  });
  expect(result.sticky).toBe("sticky");
  expect(result.inside).toBe(true);
  expect(Math.abs(result.below)).toBeLessThanOrEqual(4);
});
