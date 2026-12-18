import { test, expect, type Page } from "@playwright/test";

async function mountSettings(page: Page) {
  await page.goto("/tests/fixture.html");
  await page.evaluate(async () => {
    const { animatedVisualSources } = await import("/demo/animated-visuals.generated.ts");
    const icon = document.createElement("winui-animated-icon") as any;
    icon.id = "probe";
    icon.src = animatedVisualSources.AnimatedSettingsVisualSource.src;
    icon.markers = animatedVisualSources.AnimatedSettingsVisualSource.markers;
    document.body.append(icon);
    await icon.updateComplete;
  });
  const icon = page.locator("#probe");
  const player = icon.locator("winui-animated-visual-player");
  await expect(player).toHaveAttribute("is-animated-visual-loaded", "");
  return { icon, player };
}

test("AnimatedIcon waits for the visual and plays the exact marker segment", async ({ page }) => {
  const { icon, player } = await mountSettings(page);
  expect(await player.evaluate((el: any) => el.autoPlay)).toBe(false);
  expect(await player.evaluate((el: any) => el.progress)).toBe(0);
  await icon.evaluate((el: any) => {
    el.state = "PointerOver";
  });
  await expect
    .poll(async () => player.evaluate((el: any) => el.progress))
    .toBeCloseTo(0.0754166667, 5);
  await expect(icon).not.toHaveAttribute("is-playing", "");
  await expect(player.locator("path").first()).toHaveAttribute("fill", "currentColor");
});

test("SpeedUpQueueOne finishes the queued state at its own end marker", async ({ page }) => {
  const { icon, player } = await mountSettings(page);
  await icon.evaluate((el: any) => {
    el.state = "PointerOver";
  });
  await expect.poll(async () => player.evaluate((el: any) => el.progress)).toBeGreaterThan(0.002);
  await icon.evaluate((el: any) => {
    el.state = "Pressed";
  });
  await expect
    .poll(async () => player.evaluate((el: any) => el.progress))
    .toBeCloseTo(0.3254166667, 5);
  await expect(icon).toHaveAttribute("state", "Pressed");
  await expect(icon).not.toHaveAttribute("is-playing", "");
});

test("all seven generated sources have geometry and complete their named transitions", async ({
  page,
}) => {
  await page.goto("/tests/fixture.html");
  const sources = await page.evaluate(async () => {
    const { animatedVisualSources } = await import("/demo/animated-visuals.generated.ts");
    return Object.entries(animatedVisualSources);
  });
  for (const [name, source] of sources) {
    await page.evaluate(
      async ({ name, source }) => {
        const icon = document.createElement("winui-animated-icon") as any;
        icon.id = "probe";
        icon.src = (source as any).src;
        icon.markers = (source as any).markers;
        if (name.includes("UpDownSmall") || name.includes("RightDownSmall")) {
          icon.state = "NormalOn";
        }
        document.body.append(icon);
        await icon.updateComplete;
      },
      { name, source },
    );
    const icon = page.locator("#probe");
    const player = icon.locator("winui-animated-visual-player");
    await expect(player).toHaveAttribute("is-animated-visual-loaded", "");
    await expect(player.locator("path[d]").first()).not.toHaveCount(0);
    const next =
      name.includes("UpDownSmall") || name.includes("RightDownSmall")
        ? "NormalOff"
        : name === "AnimatedChevronDownSmallVisualSource"
          ? "Pressed"
          : "PointerOver";
    await icon.evaluate((el: any, state: string) => {
      el.state = state;
    }, next);
    const transition =
      next === "NormalOff" ? "NormalOnToNormalOff_End" : "NormalTo" + next + "_End";
    await expect
      .poll(async () => player.evaluate((el: any) => el.progress))
      .toBeCloseTo((source as any).markers[transition], 5);
    await expect(icon).not.toHaveAttribute("is-playing", "");
    await icon.evaluate((el) => el.remove());
  }
});

test("the selector reaches every source without an unsupported fallback", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=AnimatedIcon");
  const search = page.locator('[data-x-name="SearchAnimatedIcon"]');
  const player = search.locator("winui-animated-visual-player");
  const selector = page.locator('[data-x-name="AnimatedVisualSourceSelection"]');
  const sources = await page.evaluate(async () => {
    const { animatedVisualSources } = await import("/demo/animated-visuals.generated.ts");
    return Object.entries(animatedVisualSources);
  });
  for (const [name, source] of sources) {
    await selector.locator(".root").click();
    await expect(selector.locator(".root")).toHaveAttribute("aria-expanded", "true");
    await selector.getByRole("option", { name, exact: true }).click();
    await expect
      .poll(async () => search.evaluate((el: any) => el.src))
      .toMatch(new RegExp(name + "\\.json$"));
    await expect(search).not.toHaveAttribute("data-unsupported-source");
    await expect(player).toHaveAttribute("is-animated-visual-loaded", "");
    await expect(player.locator("path[d]").first()).not.toHaveCount(0);
    expect((source as any).src).toContain(name);
  }
});

test("the Gallery drives Find and Settings from their parent controls", async ({ page }) => {
  await page.goto("/index.html?w=1200&h=800&theme=light&page=AnimatedIcon");
  const search = page.locator('[data-x-name="SearchAnimatedIcon"]');
  const searchPlayer = search.locator("winui-animated-visual-player");
  await expect
    .poll(async () => search.evaluate((el: any) => el.src))
    .toMatch(/AnimatedFindVisualSource\.json$/);
  await expect(searchPlayer).toHaveAttribute("is-animated-visual-loaded", "");
  const selector = page.locator('[data-x-name="AnimatedVisualSourceSelection"]');
  await expect(selector).toHaveAttribute("selected", "AnimatedFindVisualSource");
  const button = search.locator("xpath=ancestor::winui-button");
  await button.hover();
  await expect
    .poll(async () => searchPlayer.evaluate((el: any) => el.progress))
    .toBeCloseTo(0.113124996, 5);
  await page.mouse.move(0, 0);
  await expect
    .poll(async () => searchPlayer.evaluate((el: any) => el.progress))
    .toBeCloseTo(0.363125014, 5);

  await selector.locator(".root").click();
  await expect(selector.locator(".root")).toHaveAttribute("aria-expanded", "true");
  await selector.getByRole("option", { name: "AnimatedSettingsVisualSource", exact: true }).click();
  await expect
    .poll(async () => search.evaluate((el: any) => el.src))
    .toMatch(/AnimatedSettingsVisualSource\.json$/);
  await expect(searchPlayer).toHaveAttribute("is-animated-visual-loaded", "");

  const item = page.locator("winui-navigation-item").filter({ hasText: "Game Settings" });
  const game = item.locator('[data-x-name="GameSettingsIcon"]');
  await expect
    .poll(async () => game.evaluate((el: any) => el.src))
    .toMatch(/AnimatedSettingsVisualSource\.json$/);
  const gamePlayer = game.locator("winui-animated-visual-player");
  await expect(gamePlayer).toHaveAttribute("is-animated-visual-loaded", "");
  await item.hover();
  await expect
    .poll(async () => gamePlayer.evaluate((el: any) => el.progress))
    .toBeCloseTo(0.0754166667, 5);
  await expect(page.locator('.sample-frame [data-type="AnimatedIcon"]')).toHaveCount(0);
  await expect(
    page.locator('.sample-frame [data-type="AnimatedSettingsVisualSource"]'),
  ).toHaveCount(0);
});
