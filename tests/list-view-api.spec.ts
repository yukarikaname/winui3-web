import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, props: Record<string, unknown> = {}) {
  await page.goto("/tests/fixture.html");
  await page.evaluate((props) => {
    const list = document.createElement("winui-list-view") as any;
    list.id = "probe";
    for (const [name, value] of Object.entries(props)) {
      if (typeof value === "string") list.setAttribute(name, value);
      else list[name] = value;
    }
    list.innerHTML =
      "<winui-list-view-item value='a'>A</winui-list-view-item><winui-list-view-item value='b'>B</winui-list-view-item><winui-list-view-item value='c'>C</winui-list-view-item>";
    document.body.append(list);
  }, props);
  await page.evaluate(async () => await (document.querySelector("#probe") as any).updateComplete);
}

test("ItemTemplate, ItemContainerStyle and ItemsPanel reach item containers", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const list = document.createElement("winui-list-view") as any;
    list.id = "probe";
    list.itemTemplate = (data: unknown) => {
      const strong = document.createElement("strong");
      strong.textContent = String(data);
      return strong;
    };
    list.itemContainerStyle = { minHeight: "52px" };
    list.itemsPanel = "Horizontal";
    list.innerHTML =
      "<winui-list-view-item value='a'>A</winui-list-view-item><winui-list-view-item value='b'>B</winui-list-view-item>";
    document.body.append(list);
    await list.updateComplete;
  });
  await expect(page.locator("#probe winui-list-view-item strong").first()).toHaveText("a");
  expect(
    await page
      .locator("#probe winui-list-view-item")
      .first()
      .evaluate((el) => getComputedStyle(el).minHeight),
  ).toBe("52px");
  expect(
    await page.locator("#probe .items").evaluate((el) => getComputedStyle(el).flexDirection),
  ).toBe("row");
});

test("IsItemClickEnabled gates item-click without changing selection", async ({ page }) => {
  await mount(page);
  await page.locator("#probe").evaluate((el) => {
    (el as any).clicks = 0;
    el.addEventListener("item-click", () => (el as any).clicks++);
  });
  await page.locator("#probe winui-list-view-item").first().click();
  expect(await page.locator("#probe").evaluate((el: any) => el.clicks)).toBe(0);
  await expect(page.locator("#probe winui-list-view-item").first()).toHaveAttribute("selected", "");
  await mount(page, { "is-item-click-enabled": "" });
  await page.locator("#probe").evaluate((el) => {
    (el as any).clicks = 0;
    el.addEventListener("item-click", () => (el as any).clicks++);
  });
  await page.locator("#probe winui-list-view-item").first().click();
  expect(await page.locator("#probe").evaluate((el: any) => el.clicks)).toBe(1);
});

test("drag reorder moves the row and remaps the selected index", async ({ page }) => {
  await mount(page, { "allow-drop": "", "can-drag-items": "", "can-reorder-items": "" });
  await page.locator("#probe winui-list-view-item").first().click();
  await page
    .locator("#probe winui-list-view-item")
    .first()
    .dragTo(page.locator("#probe winui-list-view-item").nth(2));
  const items = page.locator("#probe winui-list-view-item");
  await expect(items.nth(0)).toHaveAttribute("value", "b");
  await expect(items.nth(1)).toHaveAttribute("value", "a");
  await expect(items.nth(1)).toHaveAttribute("selected", "");
});

test("AllowDrop and CanReorderItems are both required", async ({ page }) => {
  await mount(page, { "can-drag-items": "" });
  await page
    .locator("#probe winui-list-view-item")
    .first()
    .dragTo(page.locator("#probe winui-list-view-item").nth(1));
  await expect(page.locator("#probe winui-list-view-item").first()).toHaveAttribute("value", "a");
});

test("GroupStyle inserts one header for each consecutive group", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const list = document.createElement("winui-list-view") as any;
    list.id = "probe";
    list.groupStyle = {
      headerTemplate: (group: string) => {
        const strong = document.createElement("strong");
        strong.textContent = group;
        return strong;
      },
    };
    list.innerHTML =
      '<winui-list-view-item group="A">A1</winui-list-view-item><winui-list-view-item group="A">A2</winui-list-view-item><winui-list-view-item group="B">B1</winui-list-view-item>';
    document.body.append(list);
    await list.updateComplete;
  });
  await expect(page.locator("#probe .group-header").allTextContents()).resolves.toEqual(["A", "B"]);
});

test("AddDeleteThemeTransition uses the source 300ms duration", async ({ page }) => {
  await mount(page, { "item-container-transitions": "AddDeleteThemeTransition" });
  const durations = await page
    .locator("#probe winui-list-view-item")
    .first()
    .evaluate((el) =>
      el
        .getAnimations()
        .map((animation) => (animation.effect as KeyframeEffect).getTiming().duration),
    );
  expect(durations).toContain(300);
});

test("scrolling placeholders are marked only outside the viewport", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const list = document.createElement("winui-list-view") as any;
    list.id = "probe";
    list.showsScrollingPlaceholders = true;
    list.innerHTML = Array.from(
      { length: 6 },
      (_, index) => `<winui-list-view-item>${index}</winui-list-view-item>`,
    ).join("");
    Object.assign(list.style, { display: "block", height: "80px", overflow: "auto" });
    document.body.append(list);
    await list.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 100));
  });
  const states = await page
    .locator("#probe winui-list-view-item")
    .evaluateAll((els) => els.map((el) => (el as HTMLElement).dataset.scrollingPlaceholder));
  expect(states.slice(0, 2)).toEqual(["false", "false"]);
  expect(states.at(-1)).toBe("true");
});

test("the Gallery maps the drag and drop properties", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ListView");
  const list = page.locator(".sample-frame winui-list-view[allow-drop][can-reorder-items]").first();
  await expect(list).toHaveAttribute("can-drag-items", "");
});
