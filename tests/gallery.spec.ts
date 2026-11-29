import { test, expect, type Page } from "@playwright/test";

const demo = "/index.html?w=704&h=511&theme=light";

async function deepText(page: Page, selector: string) {
  return page.evaluate((query) => {
    const found: Element[] = [];
    const collect = (root: ParentNode) => {
      found.push(...root.querySelectorAll(query));
      for (const node of root.querySelectorAll("*")) {
        const shadow = (node as HTMLElement).shadowRoot;
        if (shadow) collect(shadow);
      }
    };
    collect(document);
    return found.map((el) => el.textContent?.trim() ?? "");
  }, selector);
}

async function openItem(page: Page, title: string) {
  await page.evaluate((name) => {
    const cards = [...document.querySelectorAll("#recent-row .sample, #recent-new .sample")];
    const card = cards.find((c) => c.textContent?.startsWith(name)) ?? cards[0];
    (card as HTMLElement).click();
  }, title);
  await page.waitForTimeout(500);
}

test.beforeEach(async ({ page }) => {
  await page.goto(demo);
  await page.waitForFunction(() => customElements.get("winui-tile") !== undefined);
  await page.waitForTimeout(600);
});

test("the home page has the app's two sample sections", async ({ page }) => {
  const headings = await page.evaluate(() =>
    [...document.querySelectorAll("#recent h2")].map((h) => h.textContent),
  );
  expect(headings).toEqual(["Recently visited", "Recently added or updated"]);

  const row = await page.evaluate(() => {
    const element = document.getElementById("recent-row") as HTMLElement;
    const cards = [...element.querySelectorAll(".sample")];
    const tops = new Set(cards.map((card) => Math.round(card.getBoundingClientRect().top)));
    return {
      singleRow: tops.size === 1,
      scrolls: element.scrollWidth > element.clientWidth,
      overflowX: getComputedStyle(element).overflowX,
    };
  });
  expect(row.singleRow).toBe(true);
  expect(row.scrolls).toBe(true);
  expect(row.overflowX).toBe("auto");

  const added = await page.evaluate(
    () => document.getElementById("recent-new")?.querySelectorAll(".sample").length ?? 0,
  );
  expect(added).toBeGreaterThan(0);
});

test("the title bar grows a back button and it returns to the page behind", async ({ page }) => {
  const hasBack = () =>
    page.evaluate(
      () => !!document.querySelector("winui-title-bar")?.shadowRoot?.querySelector(".back"),
    );
  expect(await hasBack()).toBe(false);

  await openItem(page, "Button");
  expect(await hasBack()).toBe(true);

  await page.evaluate(() => {
    const bar = document.querySelector("winui-title-bar") as HTMLElement;
    (bar.shadowRoot?.querySelector(".back") as HTMLElement).click();
  });
  await page.waitForTimeout(500);
  expect(await page.evaluate(() => !document.getElementById("page-home")?.hidden)).toBe(true);
  expect(await hasBack()).toBe(false);
});

test("the item page carries PageHeader's action row", async ({ page }) => {
  await openItem(page, "Button");

  const labels = await page.evaluate(() =>
    [...document.querySelectorAll(".item-actions-right winui-button")].map((button) =>
      button.getAttribute("aria-label"),
    ),
  );
  expect(labels).toEqual(expect.arrayContaining(["Toggle theme", "Copy link"]));

  await page.evaluate(() => {
    const copy = [...document.querySelectorAll(".item-actions-right winui-button")].find(
      (button) => button.getAttribute("aria-label") === "Copy link",
    ) as HTMLElement;
    copy.click();
  });
  await page.waitForTimeout(200);

  const tip = await page.evaluate(() => {
    const element = document.querySelector(".tip-popup") as HTMLElement;
    return {
      open: element.hasAttribute("is-open"),
      heading: element.getAttribute("heading"),
      subtitle: element.getAttribute("subtitle"),
      width: Math.round(element.getBoundingClientRect().width),
    };
  });
  expect(tip.open).toBe(true);
  expect(tip.heading).toBe("Quickly reference this sample!");
  expect(tip.subtitle).toContain("paste this link into the Run dialog");
  expect(tip.width).toBeGreaterThanOrEqual(320);
});

test("settings sections are expanders again", async ({ page }) => {
  await page.evaluate(() => {
    const settings = [...document.querySelectorAll("winui-navigation-item")].find(
      (item) => item.getAttribute("value") === "settings",
    ) as HTMLElement;
    (settings.shadowRoot?.querySelector("button") as HTMLElement).click();
  });
  await page.waitForTimeout(500);

  const state = await page.evaluate(() => {
    const cards = [...document.querySelectorAll("winui-settings-card")];
    const sound = cards.find((card) => card.getAttribute("heading") === "Sound")!;
    const about = cards.find((card) => card.getAttribute("heading")?.startsWith("WinUI Gallery"))!;
    return {
      soundExpandable: sound.hasAttribute("expandable"),
      soundExpanded: sound.hasAttribute("expanded"),
      aboutExpandable: about.hasAttribute("expandable"),
      aboutExpanded: about.hasAttribute("expanded"),
      childCards: about.querySelectorAll('[slot="children"]').length,
    };
  });
  expect(state.soundExpandable).toBe(true);
  expect(state.soundExpanded).toBe(false);
  expect(state.aboutExpandable).toBe(true);
  expect(state.aboutExpanded).toBe(false);
  expect(state.childCards).toBe(4);

  await page.evaluate(() => {
    const sound = [...document.querySelectorAll("winui-settings-card")].find(
      (card) => card.getAttribute("heading") === "Sound",
    ) as HTMLElement;
    (sound.shadowRoot?.querySelector(".chevron") as HTMLElement).click();
  });
  await page.waitForTimeout(100);
  const expanded = await page.evaluate(() => {
    const sound = [...document.querySelectorAll("winui-settings-card")].find(
      (card) => card.getAttribute("heading") === "Sound",
    ) as HTMLElement;
    const child = sound.querySelector('[slot="children"]') as HTMLElement;
    return {
      expanded: sound.hasAttribute("expanded"),
      childVisible: child.getBoundingClientRect().height > 0,
    };
  });
  expect(expanded.expanded).toBe(true);
  expect(expanded.childVisible).toBe(true);
});

test("the recent row carries the scroller's two buttons", async ({ page }) => {
  const state = await page.evaluate(() => {
    const row = document.getElementById("recent-row") as HTMLElement;
    const back = document.querySelector(".scroll-button.back") as HTMLElement;
    const forward = document.querySelector(".scroll-button.forward") as HTMLElement;
    return {
      buttons: document.querySelectorAll(".scroll-button").length,
      backHidden: back.hidden,
      forwardHidden: forward.hidden,
      size:
        Math.round(forward.getBoundingClientRect().width) +
        "x" +
        Math.round(forward.getBoundingClientRect().height),
      scrolls: row.scrollWidth > row.clientWidth,
    };
  });
  expect(state.buttons).toBe(2);
  expect(state.scrolls).toBe(true);
  expect(state.backHidden).toBe(true);
  expect(state.forwardHidden).toBe(false);
  expect(state.size).toBe("16x38");

  await page.click(".scroll-button.forward");
  await page.waitForTimeout(600);
  const after = await page.evaluate(() => ({
    scrollLeft: (document.getElementById("recent-row") as HTMLElement).scrollLeft,
    backHidden: (document.querySelector(".scroll-button.back") as HTMLElement).hidden,
  }));
  expect(after.scrollLeft).toBeGreaterThan(0);
  expect(after.backHidden).toBe(false);
});

test("the source drop-down links to the control and the sample page", async ({ page }) => {
  await openItem(page, "Button");
  const links = await page.evaluate(() => {
    const buttons = [...document.querySelectorAll(".item-actions-left winui-button")];
    const source = buttons.find((button) => button.textContent?.includes("Source")) as HTMLElement;
    if (!source) return null;
    source.click();
    return null;
  });
  expect(links).toBeNull();
  await page.waitForTimeout(150);

  const menus = await page.evaluate(() =>
    [...document.querySelectorAll("winui-menu-flyout")]
      .filter((menu) => !menu.hidden)
      .flatMap((menu) =>
        [...menu.querySelectorAll("a")].map((anchor) => anchor.getAttribute("href")),
      ),
  );
  expect(menus).toContain(
    "https://github.com/microsoft/microsoft-ui-xaml/tree/main/controls/dev/CommonStyles/Button_themeresources.xaml",
  );
  expect(menus).toContain(
    "https://github.com/microsoft/WinUI-Gallery/tree/main/WinUIGallery/Samples/Button/ButtonPage.xaml",
  );
  expect(menus).toContain(
    "https://github.com/microsoft/WinUI-Gallery/tree/main/WinUIGallery/Samples/Button/ButtonPage.xaml.cs",
  );
});

test("the item page renders the sample from the gallery's compiled page", async ({ page }) => {
  await openItem(page, "Button");
  await page.waitForSelector(".x-example", { timeout: 5000 });

  const sample = await page.evaluate(() => {
    const frame = document.querySelector(".sample-frame")!;
    const headers = [...frame.querySelectorAll(".x-example-header")]
      .filter((header) => !header.hidden)
      .map((header) => header.textContent);
    const expander = frame.querySelector("winui-expander") as HTMLElement;
    return {
      examples: frame.querySelectorAll(".x-example").length,
      headers,
      buttons: [...frame.querySelectorAll("winui-button")].map((button) =>
        button.textContent?.trim(),
      ),
      expander: expander?.getAttribute("heading"),
      collapsed: !expander?.hasAttribute("expanded"),
    };
  });
  expect(sample.examples).toBe(4);
  expect(sample.headers).toContain("A simple Button with text content.");
  expect(sample.buttons).toContain("Standard XAML button");
  expect(sample.buttons).toContain("Accent style button");
  expect(sample.expander).toBe("Source code");
  expect(sample.collapsed).toBe(true);
});

test("a sample option drives the sample through its x:Bind", async ({ page }) => {
  await openItem(page, "Button");
  await page.waitForSelector(".x-example", { timeout: 5000 });

  const before = await page.evaluate(() => {
    const first = document.querySelector(".sample-frame .x-example")!;
    return (first.querySelector("winui-button") as HTMLElement).hasAttribute("disabled");
  });
  expect(before).toBe(false);

  const toggle = () =>
    page.evaluate(() => {
      const first = document.querySelector(".sample-frame .x-example")!;
      (first.querySelector("winui-checkbox") as HTMLElement).click();
    });

  await toggle();
  await page.waitForFunction(() =>
    document.querySelector(".sample-frame .x-example winui-button")!.hasAttribute("disabled"),
  );
  expect(
    await page.evaluate(() =>
      document.querySelector(".sample-frame .x-example winui-button")!.hasAttribute("disabled"),
    ),
  ).toBe(true);

  await toggle();
  await page.waitForFunction(
    () =>
      !document.querySelector(".sample-frame .x-example winui-button")!.hasAttribute("disabled"),
  );
});

test("the source code view carries the sample's XAML and C#", async ({ page }) => {
  await openItem(page, "Button");
  await page.waitForSelector(".x-example", { timeout: 5000 });

  const example = page.locator(".sample-frame .x-example").first();
  await example
    .locator("winui-expander")
    .evaluate((element) => (element as HTMLElement).setAttribute("expanded", ""));
  await page.waitForFunction(() => {
    const body = document.querySelector(".sample-frame .x-example .x-code-body");
    return body !== null && body.textContent !== "";
  });

  const code = await page.evaluate(() => {
    const first = document.querySelector(".sample-frame .x-example")!;
    return {
      tabs: [...first.querySelectorAll(".x-code-tab")].map((tab) => tab.textContent),
      body: first.querySelector(".x-code-body")?.textContent ?? "",
    };
  });
  expect(code.tabs).toEqual(["XAML", "C#"]);
  expect(code.body).toContain('<Button Content="Standard XAML button"');

  await page.evaluate(() => {
    const tabs = [...document.querySelectorAll(".x-code-tab")] as HTMLElement[];
    tabs.find((tab) => tab.textContent === "C#")!.click();
  });
  const sharp = await page.evaluate(
    () => document.querySelector(".x-code-body")?.textContent ?? "",
  );
  expect(sharp).toContain("Button_Click");
});

test("a sample page with unported controls still renders its layout", async ({ page }) => {
  await openItem(page, "ComboBox");
  await page.waitForSelector(".x-example", { timeout: 5000 });

  const shape = await page.evaluate(() => {
    const frame = document.querySelector(".sample-frame")!;
    return {
      examples: frame.querySelectorAll(".x-example").length,
      text: frame.textContent?.replace(/\s+/g, " ").trim() ?? "",
      height: Math.round(frame.getBoundingClientRect().height),
    };
  });
  expect(shape.examples).toBeGreaterThan(0);
  expect(shape.height).toBeGreaterThan(100);
  expect(shape.text.length).toBeGreaterThan(40);
});

test("ctrl+f focuses the search box", async ({ page }) => {
  await page.keyboard.press("Control+f");
  const focused = await page.evaluate(() => {
    const box = document.querySelector("winui-text-box") as HTMLElement & {
      shadowRoot: ShadowRoot;
    };
    return box.shadowRoot.activeElement?.tagName ?? null;
  });
  expect(focused).toBe("INPUT");
});

test("the sample renderer paints theme brushes and acrylic", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { renderSample } = await import("/demo/sample.ts");
    const tree = {
      roots: [
        {
          t: "Rectangle",
          p: { Width: 20, Height: 20, Fill: { r: "AccentFillColorDefaultBrush" } },
          c: [],
        },
        {
          t: "Rectangle",
          p: { Width: 20, Height: 20, Fill: { r: "AcrylicInAppFillColorDefaultBrush" } },
          c: [],
        },
      ],
    };
    const holder = document.createElement("div");
    document.body.append(holder);
    holder.append(renderSample(tree));
    const [solid, acrylic] = [...holder.querySelectorAll<HTMLElement>(".x-shape")];
    const background = getComputedStyle(solid).backgroundColor;
    const acrylicClass = acrylic.classList.contains("winui-acrylic");
    holder.remove();
    return { background, acrylicClass };
  });
  expect(result.background).not.toBe("rgba(0, 0, 0, 0)");
  expect(result.acrylicClass).toBe(true);
});

test("home cards use the theme's translucent fills", async ({ page }) => {
  const look = await page.evaluate(() => {
    const tile = document.querySelector("winui-tile") as HTMLElement & { shadowRoot: ShadowRoot };
    const acrylic = getComputedStyle(tile.shadowRoot.querySelector("a")!, "::before");
    const card = document.querySelector("#recent-row .sample") as HTMLElement;
    const style = getComputedStyle(card);
    return {
      backdrop: acrylic.backdropFilter,
      tileFill: acrylic.backgroundColor,
      cardFill: style.backgroundColor,
      cardBorder: style.borderTopColor,
    };
  });

  expect(look.backdrop).toContain("blur");

  const alpha = (value: string) => {
    const match = value.includes("/") ? /\/\s*([\d.]+)/.exec(value) : /,\s*([\d.]+)\)/.exec(value);
    return match ? Number(match[1]) : 1;
  };
  expect(alpha(look.tileFill)).toBeCloseTo(0.7, 2);
  expect(alpha(look.cardFill)).toBeCloseTo(0.702, 2);
  expect(alpha(look.cardBorder)).toBeCloseTo(0.059, 2);
});

test("the gallery's own assets are used", async ({ page }) => {
  await page.waitForFunction(() =>
    [...document.querySelectorAll("img")].every((img) => img.complete && img.naturalWidth > 0),
  );

  const assets = await page.evaluate(() => ({
    hero: document.querySelector(".hero-media img")?.getAttribute("src") ?? "",
    tiles: [...document.querySelectorAll("winui-tile img")].map((img) => img.getAttribute("src")),
    icon: document.querySelector("winui-title-bar")?.getAttribute("app-icon") ?? "",
  }));

  expect(assets.hero).toContain("GalleryHeaderImage.png");
  expect(assets.tiles.join(" ")).toContain("HomeHeaderTiles/Header-");
  expect(assets.icon).toContain("GalleryIcon.ico");
});

test("the pane uses the gallery's own Segoe glyphs", async ({ page }) => {
  const pathOf = (item: Element) =>
    (item as HTMLElement).shadowRoot
      ?.querySelector("winui-icon")
      ?.shadowRoot?.querySelector("path")
      ?.getAttribute("d") ?? "";

  await page.waitForFunction(() => {
    const items = [...document.querySelectorAll("winui-navigation-item")];
    return ["home", "FundamentalsItem", "DesignItem"].every((value) => {
      const item = items.find((candidate) => candidate.getAttribute("value") === value);
      return (
        item?.shadowRoot?.querySelector("winui-icon")?.shadowRoot?.querySelector("path") !== null
      );
    });
  });

  const glyphs = await page.evaluate(() => {
    const pathOf = (item: Element) =>
      (item as HTMLElement).shadowRoot
        ?.querySelector("winui-icon")
        ?.shadowRoot?.querySelector("path")
        ?.getAttribute("d") ?? "";
    return ["home", "FundamentalsItem", "DesignItem"].map((value) => {
      const item = [...document.querySelectorAll("winui-navigation-item")].find(
        (candidate) => candidate.getAttribute("value") === value,
      )!;
      return { value, path: pathOf(item) };
    });
  });
  for (const glyph of glyphs) expect(glyph.path.length).toBeGreaterThan(100);
});

test("the content sits on the layer WinUI paints behind it", async ({ page }) => {
  const fill = await page.evaluate(() => {
    const style = getComputedStyle(document.querySelector(".page") as HTMLElement);
    return style.backgroundColor;
  });
  const alpha = Number(fill.slice(fill.lastIndexOf(",") + 1, -1));
  expect(alpha).toBeCloseTo(0.502, 2);
});

test("the pane follows NavigationView's display modes", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light");
  await page.waitForTimeout(700);
  const expanded = await page.evaluate(() => {
    const nav = document.querySelector("winui-navigation-view") as HTMLElement & { open: boolean };
    const shell = document.querySelector(".shell") as HTMLElement;
    return {
      open: nav.hasAttribute("open"),
      overlay: nav.hasAttribute("overlay"),
      column: getComputedStyle(shell).gridTemplateColumns.split(" ")[0],
    };
  });
  expect(expanded).toEqual({ open: true, overlay: false, column: "320px" });

  await page.goto("/index.html?w=600&h=800&theme=light");
  await page.waitForTimeout(700);
  const minimal = await page.evaluate(() => {
    const nav = document.querySelector("winui-navigation-view") as HTMLElement & { open: boolean };
    const shell = document.querySelector(".shell") as HTMLElement;
    return {
      minimal: nav.hasAttribute("minimal"),
      overlay: nav.hasAttribute("overlay"),
      open: nav.hasAttribute("open"),
      column: getComputedStyle(shell).gridTemplateColumns.split(" ")[0],
    };
  });
  expect(minimal).toEqual({ minimal: true, overlay: true, open: false, column: "0px" });

  const before = await page.evaluate(
    () => (document.querySelector(".page") as HTMLElement).getBoundingClientRect().x,
  );
  await page.evaluate(() =>
    (
      (
        document.querySelector("winui-title-bar") as HTMLElement & { shadowRoot: ShadowRoot }
      ).shadowRoot.querySelector(".pane-toggle") as HTMLElement
    ).click(),
  );
  await page.waitForTimeout(300);
  const opened = await page.evaluate(() => {
    const nav = document.querySelector("winui-navigation-view") as HTMLElement;
    const shell = document.querySelector(".shell") as HTMLElement;
    return {
      open: nav.hasAttribute("open"),
      width: Math.round(nav.getBoundingClientRect().width),
      column: getComputedStyle(shell).gridTemplateColumns.split(" ")[0],
      pageX: (document.querySelector(".page") as HTMLElement).getBoundingClientRect().x,
    };
  });
  expect(opened.open).toBe(true);
  expect(opened.width).toBe(320);
  expect(opened.column).toBe("0px");
  expect(opened.pageX).toBe(before);

  const tops = await page.evaluate(() => {
    const nav = document.querySelector("winui-navigation-view") as HTMLElement;
    const bar = document.querySelector("winui-title-bar") as HTMLElement;
    return {
      nav: Math.round(nav.getBoundingClientRect().y),
      barBottom: Math.round(bar.getBoundingClientRect().bottom),
    };
  });
  expect(tops.nav).toBe(tops.barBottom);
});

test("narrow window uses the Gallery's small card layout", async ({ page }) => {
  const openAll = async () => {
    await page.evaluate(() => {
      const item = document.querySelector('winui-navigation-item[value="all"]') as HTMLElement & {
        shadowRoot: ShadowRoot;
      };
      item.shadowRoot.querySelector<HTMLButtonElement>("button")!.click();
    });
    await page.waitForTimeout(400);
  };
  const card = () =>
    page.evaluate(() => {
      const node = document.querySelector(".list .sample") as HTMLElement;
      const list = document.querySelector(".list") as HTMLElement;
      const rect = node.getBoundingClientRect();
      return {
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        marginBottom: getComputedStyle(node).marginBottom,
        paddingLeft: getComputedStyle(list).paddingLeft,
        content: list.clientWidth - 32,
      };
    });

  await page.goto("/index.html?w=600&h=800&theme=light");
  await page.waitForFunction(() => customElements.get("winui-tile") !== undefined);
  await page.waitForTimeout(600);
  await openAll();
  const narrow = await card();
  expect(narrow.height).toBe(120);
  expect(narrow.width).toBe(narrow.content);
  expect(narrow.marginBottom).toBe("12px");
  expect(narrow.paddingLeft).toBe("16px");

  await page.goto("/index.html?w=1200&h=800&theme=light");
  await page.waitForFunction(() => customElements.get("winui-tile") !== undefined);
  await page.waitForTimeout(600);
  await openAll();
  const wide = await card();
  expect(wide).toMatchObject({ width: 300, height: 96, marginBottom: "12px", paddingLeft: "24px" });
});

test("the demo window resizes across the pane thresholds", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/index.html?w=900&h=700&theme=light");
  await page.waitForFunction(() => customElements.get("winui-tile") !== undefined);
  await page.waitForTimeout(700);

  const state = () =>
    page.evaluate(() => {
      const win = document.querySelector(".window") as HTMLElement;
      const nav = document.querySelector("winui-navigation-view") as HTMLElement & {
        open: boolean;
      };
      return {
        width: Math.round(win.getBoundingClientRect().width),
        mode: win.dataset.navMode,
        open: nav.open,
        rail: Math.round(nav.getBoundingClientRect().width),
      };
    });

  const drag = async (dx: number, dy: number) => {
    const handle = page.locator(".window .edge-se");
    const box = (await handle.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + dx, box.y + box.height / 2 + dy, { steps: 8 });
    await page.mouse.up();
    await page.waitForTimeout(400);
  };

  const compact = await page.evaluate(
    () => document.querySelector(".window")!.getBoundingClientRect().height,
  );
  expect((await state()).mode).toBe("compact");
  await drag(300, 100);
  let now = await state();
  expect(now.width).toBeGreaterThan(1008);
  expect(now).toMatchObject({ mode: "expanded", open: true, rail: 320 });
  expect(
    await page.evaluate(() => document.querySelector(".window")!.getBoundingClientRect().height),
  ).toBeGreaterThan(compact);

  await drag(-500, -100);
  now = await state();
  expect(now.width).toBeLessThan(1008);
  expect(now).toMatchObject({ mode: "compact", open: false, rail: 48 });
});

test("the compact group flyout uses the in-app acrylic layers", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/index.html?w=800&h=720&theme=light");
  await page.waitForFunction(() => customElements.get("winui-tile") !== undefined);
  await page.waitForTimeout(700);
  await page.evaluate(() => {
    const design = [...document.querySelectorAll("winui-navigation-item")].find(
      (item) => (item as HTMLElement & { value: string }).value === "DesignItem",
    ) as HTMLElement & { shadowRoot: ShadowRoot };
    design.shadowRoot.querySelector<HTMLButtonElement>("button")!.click();
  });
  await page.waitForSelector("[data-nav-flyout]");
  const style = await page.evaluate(() => {
    const flyout = document.querySelector("[data-nav-flyout]") as HTMLElement;
    const before = getComputedStyle(flyout, "::before");
    const after = getComputedStyle(flyout, "::after");
    return {
      className: flyout.className,
      blur: getComputedStyle(flyout).backdropFilter,
      tint: before.backgroundColor,
      luminosity: after.opacity,
      blend: after.mixBlendMode,
      color: after.backgroundColor,
    };
  });
  expect(style.className).toBe("winui-acrylic-inapp");
  expect(style.blur).toContain("blur(30px)");
  // TintOpacity is 0 in light; the visible coat is TintLuminosityOpacity on the tint colour.
  expect(style.tint).toMatch(/(?:\([^)]*0\)|0\))$/);
  expect(style.tint).toMatch(/\/ 0\)$|rgba\(0, 0, 0, 0\)$/);
  expect(style.luminosity).toBe("0.85");
  expect(style.blend).toBe("luminosity");
  expect(style.color).toBe("rgb(252, 252, 252)");
});

test("the compact pane starts on Home with the rail indicator", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/index.html?w=800&h=720&theme=light");
  await page.waitForFunction(() => customElements.get("winui-tile") !== undefined);
  await page.waitForTimeout(700);
  const state = await page.evaluate(() => {
    const nav = document.querySelector("winui-navigation-view") as HTMLElement & {
      open: boolean;
      selected: string;
    };
    const home = [...nav.querySelectorAll("winui-navigation-item")].find(
      (item) => (item as HTMLElement & { value: string }).value === "home",
    ) as HTMLElement & { shadowRoot: ShadowRoot };
    const button = home.shadowRoot.querySelector("button")!.getBoundingClientRect();
    const indicator = home.shadowRoot.querySelector(".indicator") as HTMLElement;
    const rect = indicator.getBoundingClientRect();
    return {
      open: nav.open,
      selected: nav.selected,
      rail: Math.round(nav.getBoundingClientRect().width),
      opacity: getComputedStyle(indicator).opacity,
      left: Math.abs(rect.left - button.left),
      centre: Math.abs(rect.top + rect.height / 2 - (button.top + button.height / 2)),
    };
  });
  expect(state).toMatchObject({ open: false, selected: "home", rail: 48, opacity: "1" });
  expect(state.left).toBeLessThanOrEqual(0.5);
  expect(state.centre).toBeLessThanOrEqual(0.5);
});

test("closing the expanded pane gives the content its width back", async ({ page }) => {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light");
  await page.waitForFunction(() => customElements.get("winui-tile") !== undefined);
  await page.waitForTimeout(700);
  const state = () =>
    page.evaluate(() => {
      const shell = document.querySelector(".shell") as HTMLElement;
      const nav = document.querySelector("winui-navigation-view") as HTMLElement & {
        open: boolean;
      };
      const main = document.querySelector("main.page") as HTMLElement;
      return {
        column: getComputedStyle(shell).gridTemplateColumns,
        nav: Math.round(nav.getBoundingClientRect().width),
        open: nav.open,
        contentLeft: Math.round(main.getBoundingClientRect().left),
      };
    });

  const wide = await state();
  expect(wide).toMatchObject({ nav: 320, open: true });
  const toggle = () =>
    page.evaluate(() => {
      const bar = document.querySelector("winui-title-bar") as HTMLElement & {
        shadowRoot: ShadowRoot;
      };
      bar.shadowRoot.querySelector<HTMLElement>(".pane-toggle")!.click();
    });
  await toggle();
  await page.waitForTimeout(400);
  const closed = await state();
  expect(closed.open).toBe(false);
  expect(closed.nav).toBe(48);
  expect(closed.column.startsWith("48px")).toBe(true);
  expect(closed.contentLeft).toBeLessThan(wide.contentLeft - 200);

  await toggle();
  await page.waitForTimeout(400);
  const reopened = await state();
  expect(reopened).toMatchObject({ nav: 320, open: true, contentLeft: wide.contentLeft });
});

test("theme switching cross-fades for BrushTransition's 150ms", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light");
  await page.waitForFunction(() => customElements.get("winui-tile") !== undefined);
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    const item = [...document.querySelectorAll("winui-navigation-item")].find(
      (node) => (node as HTMLElement & { value: string }).value === "all",
    ) as HTMLElement & { shadowRoot: ShadowRoot };
    item.shadowRoot.querySelector<HTMLButtonElement>("button")!.click();
  });
  await page.waitForSelector(".list .sample");
  await page.locator(".list .sample").first().click();
  await page.waitForTimeout(400);

  await page.locator(".item-actions-right winui-button").first().click();
  const during = await page.evaluate(() => {
    const window_ = document.querySelector(".window") as HTMLElement;
    return {
      theme: document.documentElement.dataset.theme,
      animating: window_.classList.contains("theme-animating"),
      transition: getComputedStyle(window_).transitionDuration,
    };
  });
  expect(during.theme).toBe("dark");
  expect(during.animating).toBe(true);
  expect(during.transition).toContain("0.15s");

  await page.waitForTimeout(300);
  expect(
    await page.evaluate(() =>
      (document.querySelector(".window") as HTMLElement).classList.contains("theme-animating"),
    ),
  ).toBe(false);
});
