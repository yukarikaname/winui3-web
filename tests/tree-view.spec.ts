import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page) {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const tree = document.createElement("winui-tree-view") as HTMLElement & {
      id: string;
      updateComplete: Promise<unknown>;
    };
    tree.id = "probe";
    tree.style.width = "320px";
    tree.innerHTML =
      '<winui-tree-view-item id="root" expandable>Root' +
      '<winui-tree-view-item id="leaf" slot="children">Leaf</winui-tree-view-item>' +
      '<winui-tree-view-item id="group" slot="children" expandable>Group' +
      '<winui-tree-view-item id="deep" slot="children">Deep</winui-tree-view-item>' +
      "</winui-tree-view-item></winui-tree-view-item>";
    document.body.append(tree);
    (document.querySelector("#root") as HTMLElement & { expanded: boolean }).expanded = true;
    (document.querySelector("#group") as HTMLElement & { expanded: boolean }).expanded = true;
    await tree.updateComplete;
  });
  await page.waitForTimeout(400);
}

const row = (page: Page, id: string) =>
  page.evaluate((name) => {
    const item = document.querySelector("#" + name) as HTMLElement & { shadowRoot: ShadowRoot };
    const host = item.getBoundingClientRect();
    const element = item.shadowRoot.querySelector(".row") as HTMLElement;
    const bounds = element.getBoundingClientRect();
    const label = item.shadowRoot.querySelector(".label") as HTMLElement;
    const chevron = item.shadowRoot.querySelector(".chevron") as HTMLElement;
    return {
      width: Math.round(bounds.width),
      host: Math.round(host.width),
      label: Math.round(label.getBoundingClientRect().left - bounds.left),
      chevron: Math.round(chevron.getBoundingClientRect().width),
    };
  }, id);

test("tree rows keep the depth indent as padding, not a narrower fill", async ({ page }) => {
  await mount(page);
  const root = await row(page, "root");
  const leaf = await row(page, "leaf");
  const deep = await row(page, "deep");
  // Every row fills the tree; TreeViewItem::UpdateIndentation only shifts the content.
  expect(leaf.width).toBe(root.width);
  expect(deep.width).toBe(root.width);
  // Content starts after the indent and the chevron cell: 16 + 28 for a leaf, 0 + 40 at the
  // root, 32 + 28 for a second-level leaf.
  expect(root.label).toBe(40);
  expect(leaf.label).toBe(44);
  expect(deep.label).toBe(60);
  // ExpandCollapseChevron is 14 + 12 + 14 for a node and 14 + 14 for a leaf.
  expect(root.chevron).toBe(40);
  expect(leaf.chevron).toBe(28);
});

test("a selected tree row carries the 3x16 accent indicator", async ({ page }) => {
  await mount(page);
  const indicator = await page.evaluate(() => {
    const item = document.querySelector("#leaf") as HTMLElement & { shadowRoot: ShadowRoot };
    const bar = item.shadowRoot.querySelector(".indicator") as HTMLElement;
    const style = getComputedStyle(bar);
    return {
      size: [style.width, style.height, style.borderRadius],
      before: style.opacity,
    };
  });
  expect(indicator.size).toEqual(["3px", "16px", "2px"]);
  expect(indicator.before).toBe("0");

  await page.locator("#leaf .row").click();
  await page.waitForTimeout(100);
  const after = await page.evaluate((name) => {
    const item = document.querySelector("#" + name) as HTMLElement & { shadowRoot: ShadowRoot };
    return {
      opacity: getComputedStyle(item.shadowRoot.querySelector(".indicator")!).opacity,
      background: getComputedStyle(item.shadowRoot.querySelector(".row")!).backgroundColor,
    };
  }, "leaf");
  expect(after.opacity).toBe("1");
  expect(after.background).not.toBe("rgba(0, 0, 0, 0)");
});
