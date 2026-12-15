import { test, expect } from "@playwright/test";

async function mountGroups(page: import("@playwright/test").Page) {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    document.body.innerHTML = `
      <div id="left">
        <winui-radio-button id="named-a" group-name="shared" checked>Named A</winui-radio-button>
        <winui-radio-button id="plain-a" checked>Plain A</winui-radio-button>
        <winui-radio-button id="plain-b">Plain B</winui-radio-button>
      </div>
      <div id="right">
        <winui-radio-button id="named-b" group-name="shared" checked>Named B</winui-radio-button>
        <winui-radio-button id="plain-c" checked>Plain C</winui-radio-button>
      </div>`;
    await Promise.all(
      [...document.querySelectorAll("winui-radio-button")].map((el: any) => el.updateComplete),
    );
    const namedB = document.querySelector("#named-b") as any;
    namedB.checked = true;
    await namedB.updateComplete;
  });
}

const checked = (page: import("@playwright/test").Page) =>
  page
    .locator("winui-radio-button")
    .evaluateAll((els) => els.map((el: any) => ({ id: el.id, checked: el.checked })));

test("a named group is mutually exclusive across parent containers", async ({ page }) => {
  await mountGroups(page);
  expect(await checked(page)).toEqual([
    { id: "named-a", checked: false },
    { id: "plain-a", checked: true },
    { id: "plain-b", checked: false },
    { id: "named-b", checked: true },
    { id: "plain-c", checked: true },
  ]);
  await page.locator("#named-a button").click();
  expect((await checked(page)).find((item) => item.id === "named-b")?.checked).toBe(false);
  expect((await checked(page)).find((item) => item.id === "plain-a")?.checked).toBe(true);
  expect((await checked(page)).find((item) => item.id === "plain-c")?.checked).toBe(true);
});

test("an unnamed group is scoped to its parent and leaves named groups alone", async ({ page }) => {
  await mountGroups(page);
  await page.locator("#plain-b button").click();
  const state = await checked(page);
  expect(state.find((item) => item.id === "plain-a")?.checked).toBe(false);
  expect(state.find((item) => item.id === "plain-b")?.checked).toBe(true);
  expect(state.find((item) => item.id === "plain-c")?.checked).toBe(true);
  expect(state.find((item) => item.id === "named-b")?.checked).toBe(true);
});

test("setting checked programmatically also updates the group", async ({ page }) => {
  await mountGroups(page);
  await page.locator("#named-a").evaluate(async (el: any) => {
    el.checked = true;
    await el.updateComplete;
  });
  const state = await checked(page);
  expect(state.find((item) => item.id === "named-a")?.checked).toBe(true);
  expect(state.find((item) => item.id === "named-b")?.checked).toBe(false);
});

test("FontWeight uses the XAML weight names", async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const el = document.createElement("winui-radio-button") as any;
    el.id = "probe";
    el.setAttribute("font-weight", "SemiBold");
    el.textContent = "Label";
    document.body.append(el);
    await el.updateComplete;
  });
  expect(
    await page.locator("#probe button").evaluate((el) => getComputedStyle(el).fontWeight),
  ).toBe("600");
  await page.locator("#probe").evaluate(async (el: any) => {
    el.fontWeight = "700";
    await el.updateComplete;
  });
  expect(
    await page.locator("#probe button").evaluate((el) => getComputedStyle(el).fontWeight),
  ).toBe("700");
});
