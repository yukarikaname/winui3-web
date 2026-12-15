import { test, expect } from "@playwright/test";

async function mount(page: import("@playwright/test").Page, cache = 0) {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async (cache) => {
    const repeater = document.createElement("winui-items-repeater") as any;
    repeater.id = "probe";
    repeater.items = Array.from({ length: 100 }, (_, index) => index);
    repeater.verticalCacheLength = cache;
    repeater.itemTemplate = (data: unknown) => {
      const item = document.createElement("span");
      item.textContent = String(data);
      item.style.display = "block";
      item.style.height = "20px";
      return item;
    };
    Object.assign(repeater.style, { display: "block", height: "100px", width: "200px" });
    document.body.append(repeater);
    await repeater.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 30));
  }, cache);
}

test("VerticalCacheLength=0 renders only the visible window", async ({ page }) => {
  await mount(page, 0);
  const items = page.locator("#probe .repeater-item");
  await expect(items).toHaveCount(5);
  await expect(items.first()).toHaveText("0");
  expect(
    await page
      .locator("#probe .spacer")
      .last()
      .evaluate((el) => el.style.height),
  ).toBe("1900px");
  await page.locator("#probe").evaluate((el) => {
    el.scrollTop = 400;
    el.dispatchEvent(new Event("scroll"));
  });
  await expect(page.locator("#probe .repeater-item").first()).toHaveText("20");
  expect(
    await page
      .locator("#probe .spacer")
      .first()
      .evaluate((el) => el.style.height),
  ).toBe("400px");
});

test("VerticalCacheLength=2 adds five items on each side", async ({ page }) => {
  await mount(page, 2);
  await page.locator("#probe").evaluate((el) => {
    el.scrollTop = 400;
    el.dispatchEvent(new Event("scroll"));
  });
  const items = page.locator("#probe .repeater-item");
  await expect(items).toHaveCount(15);
  await expect(items.first()).toHaveText("15");
  await expect(items.last()).toHaveText("29");
  expect(
    await page
      .locator("#probe .spacer")
      .first()
      .evaluate((el) => el.style.height),
  ).toBe("300px");
});

test("HorizontalCacheLength uses the horizontal viewport", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const repeater = document.createElement("winui-items-repeater") as any;
    repeater.id = "probe";
    repeater.layout = "horizontal";
    repeater.horizontalCacheLength = 2;
    repeater.items = Array.from({ length: 50 }, (_, index) => index);
    repeater.itemTemplate = (data: unknown) => {
      const item = document.createElement("span");
      item.textContent = String(data);
      item.style.display = "block";
      item.style.width = "20px";
      return item;
    };
    Object.assign(repeater.style, { display: "block", width: "100px", height: "40px" });
    document.body.append(repeater);
    await repeater.updateComplete;
    await new Promise((resolve) => setTimeout(resolve, 30));
  });
  await expect(page.locator("#probe .repeater-item")).toHaveCount(10);
});

test("the Gallery explicitly disables cache", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=ItemsRepeater");
  const repeater = page
    .locator('.sample-frame winui-items-repeater[vertical-cache-length="0"]')
    .first();
  await expect(repeater).toHaveAttribute("horizontal-cache-length", "0");
});
