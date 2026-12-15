import { test, expect } from "@playwright/test";

test("ItemTemplate and ItemTemplateSelector render each item's own data", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const tree = document.createElement("winui-tree-view") as any;
    tree.id = "probe";
    tree.innerHTML =
      "<winui-tree-view-item value='a'>Alpha</winui-tree-view-item><winui-tree-view-item value='b'>Beta</winui-tree-view-item>";
    tree.itemTemplateSelector = (data: unknown) => (value: unknown) => {
      const element = document.createElement(data === "a" ? "strong" : "em");
      element.textContent = String(value);
      return element;
    };
    document.body.append(tree);
    await tree.updateComplete;
  });
  await expect(
    page.locator("#probe winui-tree-view-item").nth(0).locator(".label strong"),
  ).toHaveText("a");
  await expect(page.locator("#probe winui-tree-view-item").nth(1).locator(".label em")).toHaveText(
    "b",
  );
});

test("dragging onto an expandable node makes it the new parent", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const tree = document.createElement("winui-tree-view") as any;
    tree.id = "probe";
    tree.allowDrop = true;
    tree.canDragItems = true;
    tree.innerHTML =
      '<winui-tree-view-item id="a" value="a">A</winui-tree-view-item><winui-tree-view-item id="b" value="b" expandable>B</winui-tree-view-item>';
    document.body.append(tree);
    await tree.updateComplete;
  });
  await expect(page.locator("#a .row")).toHaveAttribute("draggable", "true");
  await page.locator("#a .row").dragTo(page.locator("#b .row"));
  await expect(page.locator("#b")).toHaveAttribute("expanded", "");
  await expect(page.locator("#b > #a")).toHaveCount(1);
  await expect(page.locator("#b > #a")).toHaveAttribute("slot", "children");
});

test("a node cannot be dropped into its own descendant and AllowDrop is required", async ({
  page,
}) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const tree = document.createElement("winui-tree-view") as any;
    tree.id = "probe";
    tree.canDragItems = true;
    tree.innerHTML =
      '<winui-tree-view-item id="root" expandable>Root<winui-tree-view-item id="child" slot="children">Child</winui-tree-view-item></winui-tree-view-item>';
    document.body.append(tree);
    (document.querySelector("#root") as any).expanded = true;
    await tree.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 400));
  });
  await page.locator("#root .row").first().dragTo(page.locator("#child .row"));
  await expect(page.locator("#child > #root")).toHaveCount(0);
  await expect(page.locator("#root > #child")).toHaveCount(1);
});

test("the Gallery enables both drag properties", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=TreeView");
  const tree = page.locator(".sample-frame winui-tree-view[allow-drop][can-drag-items]").first();
  await expect(tree).toHaveAttribute("allow-drop", "");
  await expect(tree).toHaveAttribute("can-drag-items", "");
});
