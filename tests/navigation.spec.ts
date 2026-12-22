import { test, expect } from "@playwright/test";

async function mountNav(page: import("@playwright/test").Page, open: boolean) {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async (isOpen) => {
    const nav = document.createElement("winui-navigation-view") as HTMLElement & {
      id: string;
      open: boolean;
      updateComplete: Promise<unknown>;
    };
    nav.id = "probe";
    nav.open = isOpen;
    nav.innerHTML =
      '<winui-navigation-item id="parent" value="parent" icon="Home" expandable>Parent' +
      '<winui-navigation-item id="child" slot="children" value="child">Child</winui-navigation-item>' +
      "</winui-navigation-item>";
    document.body.append(nav);
    await nav.updateComplete;
    // The child row only lays out while its group is open.
    (document.querySelector("#parent") as HTMLElement & { expanded: boolean }).expanded = isOpen;
    await nav.updateComplete;
  }, open);
}

const inset = (page: import("@playwright/test").Page, id: string) =>
  page.evaluate((name) => {
    const item = document.querySelector("#" + name) as HTMLElement & { shadowRoot: ShadowRoot };
    const button = item.shadowRoot.querySelector("button")!.getBoundingClientRect();
    const label = item.shadowRoot.querySelector(".label")!.getBoundingClientRect();
    return Math.round(label.left - button.left);
  }, id);

test("navigation rows keep the source icon column and depth indent", async ({ page }) => {
  await mountNav(page, true);
  await page.waitForTimeout(200);
  // Parent: a 40px icon column (CompactPaneLength - 8) and the content presenter's 4px margin.
  expect(await inset(page, "parent")).toBe(44);
  // Child: the same 40px column plus Depth(1) * 31px indentation.
  expect(await inset(page, "child")).toBe(75);
});

test("compact flyout rows drop the pane indent and size to their content", async ({ page }) => {
  await mountNav(page, false);
  await page.evaluate(() => {
    const parent = document.querySelector("#parent") as HTMLElement & { shadowRoot: ShadowRoot };
    parent.shadowRoot.querySelector<HTMLButtonElement>("button")!.click();
  });
  await page.waitForFunction(() => {
    const surface = document.querySelector("[data-nav-flyout]");
    const row = surface?.querySelector("winui-navigation-item") as
      (HTMLElement & { shadowRoot: ShadowRoot | null }) | null;
    return row?.shadowRoot?.querySelector(".label") != null;
  });
  await page.evaluate(async () => {
    const surface = document.querySelector("[data-nav-flyout]") as HTMLElement;
    await Promise.all(
      surface.getAnimations().map((animation) => animation.finished.catch(() => null)),
    );
  });
  const flyout = await page.evaluate(() => {
    const surface = document.querySelector("[data-nav-flyout]") as HTMLElement;
    const child = surface.querySelector("winui-navigation-item") as HTMLElement & {
      shadowRoot: ShadowRoot;
    };
    const button = child.shadowRoot.querySelector("button")!.getBoundingClientRect();
    const label = child.shadowRoot.querySelector(".label") as HTMLElement;
    return {
      width: Math.round(surface.getBoundingClientRect().width),
      inset: Math.round(label.getBoundingClientRect().left - button.left),
      align: getComputedStyle(label).textAlign,
    };
  });
  // The flyout is a menu: it does not reserve the pane's icon column, so the label starts at
  // the 4px presenter margin plus the content presenter's 4px, like a MenuFlyout row.
  expect(flyout.inset).toBe(12);
  // The label fills the row, so it must not let the button's default centring move the words.
  expect(flyout.align).toBe("start");
  expect(flyout.width).toBeLessThan(200);
});

test("top-mode tabs are content-sized and the selected hint matches the tab", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const nav = document.createElement("winui-navigation-view") as HTMLElement & {
      id: string;
      selected: string;
      updateComplete: Promise<unknown>;
    };
    nav.id = "probe";
    nav.setAttribute("pane-display-mode", "top");
    nav.style.width = "600px";
    nav.innerHTML =
      '<winui-navigation-item value="home">Home</winui-navigation-item>' +
      '<winui-navigation-item value="wide">A much longer title</winui-navigation-item>';
    document.body.append(nav);
    nav.selected = "home";
    await nav.updateComplete;
  });
  const read = () =>
    page.evaluate(() => {
      const nav = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
      return [...nav.querySelectorAll("winui-navigation-item")].map((item) => {
        const host = item.getBoundingClientRect();
        const button = item.shadowRoot!.querySelector("button")!.getBoundingClientRect();
        return {
          value: item.getAttribute("value"),
          host: Math.round(host.width),
          tab: Math.round(button.width),
        };
      });
    });
  const tabs = await read();
  // Each tab is as wide as its label plus TopNavigationViewItemInnerHeaderMargin; the
  // selected one's fill is the tab, not the whole strip.
  expect(tabs[0].tab).toBe(tabs[0].host);
  expect(tabs[1].tab).toBe(tabs[1].host);
  expect(tabs[1].tab).toBeGreaterThan(tabs[0].tab);
});

test("closing the pane hides an expanded group's rows in the rail", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const nav = document.createElement("winui-navigation-view") as HTMLElement & {
      id: string;
      open: boolean;
      updateComplete: Promise<unknown>;
    };
    nav.id = "probe";
    nav.style.width = "320px";
    nav.open = true;
    nav.innerHTML =
      '<winui-navigation-item id="group" value="group" icon="Home" expandable>Group' +
      Array.from(
        { length: 5 },
        (_, index) =>
          '<winui-navigation-item slot="children" value="child' +
          index +
          '">Child ' +
          index +
          "</winui-navigation-item>",
      ).join("") +
      "</winui-navigation-item>";
    document.body.append(nav);
    await nav.updateComplete;
    const group = document.querySelector("#group") as HTMLElement & {
      shadowRoot: ShadowRoot;
      expanded: boolean;
    };
    group.shadowRoot.querySelector<HTMLButtonElement>("button")!.click();
    await nav.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 400));
  });
  const state = () =>
    page.evaluate(() => {
      const group = document.querySelector("#group") as HTMLElement & {
        shadowRoot: ShadowRoot;
        expanded: boolean;
      };
      const button = group.shadowRoot.querySelector("button") as HTMLElement;
      const children = group.shadowRoot.querySelector(".children") as HTMLElement;
      return {
        expanded: group.expanded,
        button: Math.round(button.getBoundingClientRect().width),
        children: getComputedStyle(children).display,
        inline: children.style.display,
      };
    });
  expect(await state()).toMatchObject({ expanded: true, children: "block" });

  await page.evaluate(() => {
    (document.querySelector("#probe") as HTMLElement & { open: boolean }).open = false;
  });
  await page.waitForTimeout(500);
  // The rail is 48px: a 40px item and hidden rows, with the group still expanded.
  expect(await state()).toMatchObject({ expanded: true, button: 40, children: "none" });

  await page.evaluate(() => {
    (document.querySelector("#probe") as HTMLElement & { open: boolean }).open = true;
  });
  await page.waitForTimeout(400);
  expect(await state()).toMatchObject({ expanded: true, children: "block" });
});

test("rapid navigation selections leave a single indicator on the new target", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const nav = document.createElement("winui-navigation-view") as HTMLElement & {
      id: string;
      open: boolean;
      selected: string;
      updateComplete: Promise<unknown>;
    };
    nav.id = "probe";
    nav.open = true;
    nav.innerHTML = ["home", "one", "two", "three"]
      .map(
        (value) =>
          '<winui-navigation-item value="' + value + '">' + value + "</winui-navigation-item>",
      )
      .join("");
    document.body.append(nav);
    await nav.updateComplete;
    const click = (value: string) => {
      const item = document.querySelector('[value="' + value + '"]') as HTMLElement & {
        shadowRoot: ShadowRoot;
      };
      item.shadowRoot.querySelector<HTMLButtonElement>("button")!.click();
    };
    click("home");
    await new Promise((resolve) => setTimeout(resolve, 60));
    click("one");
    await new Promise((resolve) => setTimeout(resolve, 60));
    click("two");
    await new Promise((resolve) => setTimeout(resolve, 60));
    click("three");
  });
  await page.waitForTimeout(850);
  const visible = await page.evaluate(() =>
    [...document.querySelectorAll("#probe winui-navigation-item")]
      .filter((item) => {
        const indicator = (
          item as HTMLElement & { shadowRoot: ShadowRoot }
        ).shadowRoot.querySelector(".indicator") as HTMLElement;
        return (
          Number(getComputedStyle(indicator).opacity) > 0 &&
          indicator.getBoundingClientRect().height > 0
        );
      })
      .map((item) => item.getAttribute("value")),
  );
  // WinUI's outgoing and incoming indicators overlap during the 600ms transition; once it
  // finishes, the outgoing one is gone and only the selected target remains.
  expect(visible).toEqual(["three"]);
});

test("an expanded group's indicator stays centred on its own 40px row", async ({ page }) => {
  await mountNav(page, true);
  await page.waitForTimeout(400);
  const geometry = await page.evaluate(() => {
    const parent = document.querySelector("#parent") as HTMLElement & { shadowRoot: ShadowRoot };
    const row = parent.shadowRoot.querySelector("button")!.getBoundingClientRect();
    const indicator = parent.shadowRoot.querySelector(".indicator")!.getBoundingClientRect();
    return {
      hostHeight: parent.getBoundingClientRect().height,
      rowCentre: row.top + row.height / 2,
      indicatorCentre: indicator.top + indicator.height / 2,
    };
  });
  expect(geometry.hostHeight).toBe(80);
  expect(geometry.indicatorCentre).toBe(geometry.rowCentre);
});

test("retargeting a selection aborts the previous indicator batch", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const nav = document.createElement("winui-navigation-view") as HTMLElement & {
      selected: string;
      open: boolean;
      updateComplete: Promise<unknown>;
    };
    nav.id = "probe";
    nav.setAttribute("is-settings-visible", "false");
    nav.open = true;
    nav.innerHTML = ["home", "one", "two"]
      .map(
        (value) =>
          '<winui-navigation-item value="' + value + '">' + value + "</winui-navigation-item>",
      )
      .join("");
    document.body.append(nav);
    nav.selected = "home";
    await nav.updateComplete;
    const click = (value: string) => {
      const item = document.querySelector('[value="' + value + '"]') as HTMLElement & {
        shadowRoot: ShadowRoot;
      };
      item.shadowRoot.querySelector<HTMLButtonElement>("button")!.click();
    };
    click("one");
    await nav.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 60));
    click("two");
    await nav.updateComplete;
  });
  const state = await page.evaluate(() =>
    [...document.querySelectorAll("#probe winui-navigation-item")].map((item) => {
      const indicator = (item as HTMLElement & { shadowRoot: ShadowRoot }).shadowRoot.querySelector(
        ".indicator",
      ) as HTMLElement;
      return {
        value: item.getAttribute("value"),
        opacity: Number(getComputedStyle(indicator).opacity),
        animations: indicator.getAnimations().length,
      };
    }),
  );
  expect(state).toEqual([
    { value: "home", opacity: 0, animations: 0 },
    { value: "one", opacity: 1, animations: 4 },
    { value: "two", opacity: 1, animations: 3 },
  ]);
});

test("the indicator offset holds until the 0.333 step instead of sliding", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const nav = document.createElement("winui-navigation-view") as HTMLElement & {
      selected: string;
      open: boolean;
      updateComplete: Promise<unknown>;
    };
    nav.id = "probe";
    nav.setAttribute("is-settings-visible", "false");
    nav.open = true;
    nav.innerHTML = ["home", "one", "two"]
      .map(
        (value) =>
          '<winui-navigation-item value="' + value + '">' + value + "</winui-navigation-item>",
      )
      .join("");
    document.body.append(nav);
    nav.selected = "home";
    await nav.updateComplete;
  });
  await page.evaluate(async () => {
    const nav = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const item = [...nav.querySelectorAll("winui-navigation-item")].find(
      (i) => i.getAttribute("value") === "two",
    )!;
    item.shadowRoot.querySelector("button")!.click();
  });
  // Sample inside the first third of the 600ms batch: the C++ single-step keyframe holds the
  // offset at 0 until 0.333 and then jumps. A slide — the easing landing on the wrong segment —
  // would show a partial offset here.
  await page.waitForTimeout(100);
  const translate = await page.evaluate(() => {
    const nav = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const home = [...nav.querySelectorAll("winui-navigation-item")].find(
      (i) => i.getAttribute("value") === "home",
    )!;
    const indicator = home.shadowRoot.querySelector(".indicator") as HTMLElement;
    return getComputedStyle(indicator).translate;
  });
  const parts = translate.trim().split(/\s+/);
  const y = translate === "none" ? "0px" : parts.length > 1 ? parts[1] : parts[0];
  expect(parseFloat(y)).toBe(0);
});

test("the rail keeps the group's bar when a child stays selected", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const nav = document.createElement("winui-navigation-view") as HTMLElement & {
      open: boolean;
      updateComplete: Promise<unknown>;
    };
    nav.id = "probe";
    nav.setAttribute("is-settings-visible", "false");
    nav.open = true;
    nav.innerHTML =
      '<winui-navigation-item value="home">home</winui-navigation-item>' +
      '<winui-navigation-item value="group" expandable>group' +
      // Nested items carry slot="children" (demo.ts:126) — the unnamed slot lives inside the
      // group's button, so an unslotted child would click through to the group's expand.
      '<winui-navigation-item value="child" slot="children">child</winui-navigation-item>' +
      "</winui-navigation-item>";
    document.body.append(nav);
    await nav.updateComplete;
    const group = nav.querySelectorAll("winui-navigation-item")[1] as HTMLElement & {
      expanded: boolean;
      updateComplete: Promise<unknown>;
    };
    group.expanded = true;
    // The attribute reflects on the item's own update, and the children only un-hide under
    // [expanded][pane-open] once it lands.
    await group.updateComplete;
    const child = group.querySelector("winui-navigation-item") as HTMLElement & {
      shadowRoot: ShadowRoot;
    };
    child.shadowRoot.querySelector("button")!.click();
    await nav.updateComplete;
  });
  const bars = () =>
    page.evaluate(() => {
      const nav = document.querySelector("#probe") as HTMLElement;
      const lit: string[] = [];
      for (const item of nav.querySelectorAll("winui-navigation-item")) {
        const indicator = (
          item as HTMLElement & { shadowRoot: ShadowRoot }
        ).shadowRoot.querySelector(".indicator") as HTMLElement;
        const style = getComputedStyle(indicator);
        if (
          style.opacity !== "0" &&
          style.display !== "none" &&
          indicator.getBoundingClientRect().height > 0
        ) {
          lit.push(item.getAttribute("value")!);
        }
      }
      return lit;
    });
  // The child's row is visible, so the bar sits on the child.
  expect(await bars()).toEqual(["child"]);
  // Closing the pane hides the children's repeater; the framework keeps the bar on the group
  // (IsRepeaterVisible, NavigationView.cpp:6055-6060) even though the group stays expanded.
  await page.evaluate(() => {
    (document.querySelector("#probe") as HTMLElement & { open: boolean }).open = false;
  });
  await page.waitForTimeout(100);
  expect(await bars()).toEqual(["group"]);
  await page.evaluate(() => {
    (document.querySelector("#probe") as HTMLElement & { open: boolean }).open = true;
  });
  await page.waitForTimeout(100);
  expect(await bars()).toEqual(["child"]);
});
