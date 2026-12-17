import { test, expect, type Page } from "@playwright/test";

async function mount(page: Page, props: Record<string, string>) {
  await page.goto("/tests/fixture.html");
  await page.evaluate((props) => {
    const el = document.createElement("winui-password-box");
    el.id = "probe";
    for (const [name, value] of Object.entries(props)) el.setAttribute(name, value);
    document.body.append(el);
  }, props);
  await page.evaluate(async () => await (document.querySelector("#probe") as any).updateComplete);
}

test("Header uses the PasswordBox template's 8px bottom margin", async ({ page }) => {
  await mount(page, { header: "Password", placeholder: "Enter your password" });
  const header = page.locator("#probe .header");
  await expect(header).toHaveText("Password");
  await expect(header).toHaveCSS("margin-bottom", "8px");
  await expect(header).toHaveCSS("font-weight", "400");
});

test("a custom PasswordChar masks the value without replacing the real input value", async ({
  page,
}) => {
  await mount(page, { value: "secret", "password-char": "#" });
  await expect(page.locator("#probe input")).toHaveValue("secret");
  await expect(page.locator("#probe input")).toHaveAttribute("type", "text");
  await expect(page.locator("#probe input")).toHaveClass("masked");
  await expect(page.locator("#probe .mask")).toHaveText("######");
  await expect(page.locator("#probe .mask")).toHaveAttribute("aria-hidden", "true");
});

test("Peek reveals only while the pointer is held", async ({ page }) => {
  await mount(page, { value: "secret" });
  const button = page.locator("#probe .reveal");
  const box = await button.boundingBox();
  await page.mouse.move(box!.x + box!.width / 2, box!.y + box!.height / 2);
  await page.mouse.down();
  await expect(page.locator("#probe input")).toHaveAttribute("type", "text");
  await expect(button).toHaveAttribute("aria-pressed", "true");
  await page.mouse.up();
  await expect(page.locator("#probe input")).toHaveAttribute("type", "password");
  await expect(button).toHaveAttribute("aria-pressed", "false");
});

test("Peek also follows a held Space key", async ({ page }) => {
  await mount(page, { value: "secret" });
  await page.locator("#probe .reveal").focus();
  await page.keyboard.down("Space");
  await expect(page.locator("#probe input")).toHaveAttribute("type", "text");
  await page.keyboard.up("Space");
  await expect(page.locator("#probe input")).toHaveAttribute("type", "password");
});

test("Hidden removes the reveal button and Visible always shows the value", async ({ page }) => {
  await mount(page, { value: "secret", "password-reveal-mode": "Hidden" });
  await expect(page.locator("#probe input")).toHaveAttribute("type", "password");
  await expect(page.locator("#probe .reveal")).toHaveCount(0);

  await mount(page, { value: "secret", "password-reveal-mode": "Visible" });
  await expect(page.locator("#probe input")).toHaveAttribute("type", "text");
  await expect(page.locator("#probe .reveal")).toHaveCount(0);
});

test("the Gallery maps PasswordChar and PasswordRevealMode", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=PasswordBox");
  await expect(
    page.locator('.sample-frame winui-password-box[password-char="#"]').first(),
  ).toBeVisible();
  const hidden = page
    .locator('.sample-frame winui-password-box[password-reveal-mode="hidden"]')
    .first();
  await expect(hidden).toBeVisible();
  await expect(hidden.locator(".reveal")).toHaveCount(0);
});

test("a disabled PasswordBox cannot reveal its value", async ({ page }) => {
  await mount(page, { value: "secret", disabled: "" });
  await expect(page.locator("#probe .reveal")).toBeDisabled();
  await page.locator("#probe .reveal").dispatchEvent("pointerdown", { button: 0 });
  await expect(page.locator("#probe input")).toHaveAttribute("type", "password");
});
