import { test, expect } from "@playwright/test";

async function openGallery(page: import("@playwright/test").Page) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=CustomUserControls");
}

test("CounterControl keeps independent live counts and automation names", async ({ page }) => {
  await openGallery(page);
  const counters = page.locator(".sample-frame .x-counter-control");
  await expect(counters).toHaveCount(2);
  const increment = counters.filter({
    has: page.getByRole("button", { name: "Increase counter" }),
  });
  const decrement = counters.filter({
    has: page.getByRole("button", { name: "Decrease counter" }),
  });
  await expect(increment.locator(".x-counter-value")).toHaveText("0");
  await expect(increment.locator(".x-counter-value")).toHaveAttribute("aria-live", "polite");
  await expect(increment.locator(".x-counter-value")).toHaveAttribute(
    "aria-label",
    "Counter value",
  );
  await increment.getByRole("button").click();
  await increment.getByRole("button").click();
  await expect(increment).toHaveAttribute("data-count", "2");
  await expect(increment.locator(".x-counter-value")).toHaveText("2");
  await expect(decrement.locator(".x-counter-value")).toHaveText("0");
  await decrement.getByRole("button").click();
  await expect(decrement).toHaveAttribute("data-count", "-1");
  await expect(decrement.locator(".x-counter-value")).toHaveText("-1");
  await expect(increment.locator(".x-counter-value")).toHaveCSS("font-size", "20px");
  await expect(increment.getByRole("button")).toHaveCSS("min-width", "100px");
});

test("ValidatedPasswordBox reports every failed rule and enables Submit only when valid", async ({
  page,
}) => {
  await openGallery(page);
  const root = page.locator('[data-x-name="PasswordInput"]');
  const input = root.locator("winui-password-box input");
  const validation = root.locator(".x-password-validation");
  const submit = page.getByRole("button", { name: "Submit", exact: true });
  await expect(root.locator("winui-password-box .header")).toHaveText("Password");
  await expect(input).toHaveAttribute("placeholder", "Enter password...");
  await expect(validation).toBeHidden();
  await expect(submit).toBeDisabled();

  await input.fill("abc");
  await expect(validation).toBeVisible();
  let lines = validation.locator(".x-password-validation-line");
  await expect(lines).toHaveCount(3);
  await expect(lines.nth(0)).toContainText("Missing uppercase");
  await expect(lines.nth(1)).toContainText("Missing number");
  await expect(lines.nth(2)).toContainText("Too short!");
  await expect(lines.nth(0)).toHaveCSS("color", "rgb(196, 43, 28)");
  await expect(submit).toBeDisabled();

  await input.fill("Abcdef1");
  lines = validation.locator(".x-password-validation-line");
  await expect(lines).toHaveCount(1);
  await expect(lines).toContainText("Too short!");
  await input.fill("Abcdefg1");
  await expect(root).toHaveAttribute("data-valid", "");
  lines = validation.locator(".x-password-validation-line");
  await expect(lines).toHaveCount(1);
  await expect(lines).toContainText("Password is valid");
  await expect(lines).toHaveCSS("color", "rgb(15, 123, 15)");
  await expect(submit).toBeEnabled();

  await page.evaluate(() => (document.documentElement.dataset.theme = "dark"));
  await expect(lines).toHaveCSS("color", "rgb(108, 203, 95)");
  await input.fill("");
  await expect(validation).toBeHidden();
  await expect(root).not.toHaveAttribute("data-valid", "");
  await expect(submit).toBeDisabled();
});

test("TemperatureConverterControl gates conversion and handles numeric and invalid input", async ({
  page,
}) => {
  await openGallery(page);
  const root = page.locator(".sample-frame .x-temperature-converter");
  const input = root.locator("winui-text-box input");
  const convert = root.getByRole("button", { name: "Convert to Fahrenheit" });
  const result = root.locator(".x-temperature-result");
  await expect(input).toHaveAttribute("placeholder", "Celsius");
  await expect(convert).toBeDisabled();
  await expect(result).toHaveText("");
  await expect(result).toHaveCSS("font-weight", "600");

  await input.fill("not a number");
  await expect(convert).toBeEnabled();
  await convert.click();
  await expect(result).toHaveText("Invalid input!");
  await input.fill("100");
  await convert.click();
  await expect(result).toHaveText("Fahrenheit: 212.00°F");
  await input.fill("0");
  await convert.click();
  await expect(result).toHaveText("Fahrenheit: 32.00°F");
  await input.fill("   ");
  await expect(convert).toBeDisabled();
  await expect(page.locator('.sample-frame [data-type="TemperatureConverterControl"]')).toHaveCount(
    0,
  );
});
