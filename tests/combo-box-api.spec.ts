import { test, expect } from "@playwright/test";

test("DisplayMemberPath and SelectedValuePath select object items", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const combo = document.createElement("winui-combo-box") as any;
    combo.id = "probe";
    combo.items = [
      { DisplayName: "Camera A", id: 1 },
      { DisplayName: "Camera B", id: 2 },
    ];
    combo.displayMemberPath = "DisplayName";
    combo.selectedValuePath = "id";
    document.body.append(combo);
    await combo.updateComplete;
    combo.selectedValue = 2;
    await combo.updateComplete;
  });
  await expect(page.locator("#probe .value")).toHaveText("Camera B");
  expect(await page.locator("#probe").evaluate((el: any) => el.selectedValue)).toBe(2);
});

test("SelectedIndex is applied after options are realized", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const combo = document.createElement("winui-combo-box") as any;
    combo.id = "probe";
    combo.setAttribute("selected-index", "2");
    combo.innerHTML =
      "<winui-combo-box-item>First</winui-combo-box-item><winui-combo-box-item>Second</winui-combo-box-item><winui-combo-box-item>Third</winui-combo-box-item>";
    document.body.append(combo);
    await combo.updateComplete;
  });
  await expect(page.locator("#probe .value")).toHaveText("Third");
  expect(await page.locator("#probe").evaluate((el: any) => el.selectedIndex)).toBe(2);
});

test("ItemTemplate renders a function and the Gallery's named custom template", async ({
  page,
}) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const combo = document.createElement("winui-combo-box") as any;
    combo.id = "probe";
    combo.items = ["Alpha"];
    combo.itemTemplate = (data: unknown) => {
      const bold = document.createElement("b");
      bold.textContent = String(data);
      return bold;
    };
    document.body.append(combo);
    await combo.updateComplete;
    combo.open = true;
    await combo.updateComplete;
  });
  await expect(page.locator("#probe .option b")).toHaveText("Alpha");

  await page.goto("/index.html?w=1200&h=800&theme=light&page=Templates");
  const combo = page
    .locator('.sample-frame winui-combo-box[item-template="CustomComboBoxItemTemplate"]')
    .first();
  await expect(combo.locator(".template-dot")).toBeVisible();
});

test("IsEditable accepts custom text and selects an exact existing label", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const combo = document.createElement("winui-combo-box") as any;
    combo.id = "probe";
    combo.isEditable = true;
    combo.innerHTML =
      "<winui-combo-box-item>Alpha</winui-combo-box-item><winui-combo-box-item>Beta</winui-combo-box-item>";
    document.body.append(combo);
    await combo.updateComplete;
  });
  const input = page.locator("#probe input.value");
  await input.fill("Custom");
  expect(await page.locator("#probe").evaluate((el: any) => el.selectedValue)).toBe("Custom");
  await input.fill("Beta");
  expect(await page.locator("#probe").evaluate((el: any) => el.selectedValue)).toBe("Beta");
  expect(await page.locator("#probe").evaluate((el: any) => el.selected)).toBe("Beta");
});

test("the Gallery maps SelectedValue", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=InfoBar");
  const combo = page
    .locator(".sample-frame winui-combo-box")
    .filter({ hasText: "Informational" })
    .first();
  await expect(combo.locator(".value")).toHaveText("Informational");
});
