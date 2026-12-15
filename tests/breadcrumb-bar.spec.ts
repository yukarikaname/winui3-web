import { test, expect } from "@playwright/test";

test("BreadcrumbBar renders items through ItemTemplate and marks the last current", async ({
  page,
}) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const bar = document.createElement("winui-breadcrumb-bar") as any;
    bar.id = "probe";
    bar.items = ["Home", "Library", "Document"];
    bar.itemTemplate = (data: unknown) => {
      const span = document.createElement("span");
      span.className = "custom-crumb";
      span.textContent = String(data);
      return span;
    };
    bar.addEventListener("invoke", (event: Event) =>
      (event.composedPath()[0] as HTMLElement).setAttribute("data-invoked", ""),
    );
    document.body.append(bar);
    await bar.updateComplete;
  });
  const items = page.locator("#probe winui-breadcrumb-bar-item");
  await expect(items).toHaveCount(3);
  await expect(items.nth(0).locator(".custom-crumb")).toHaveText("Home");
  await expect(items.nth(2)).toHaveAttribute("current", "");
  await expect(items.nth(2).locator(".chevron")).toBeHidden();
  await items.nth(0).locator("button").click();
  await expect(items.nth(0)).toHaveAttribute("data-invoked", "");
});
