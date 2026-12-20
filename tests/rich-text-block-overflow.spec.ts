import { test, expect, type Page } from "@playwright/test";

type FlowElement = HTMLElement & { renderRoot: ParentNode };

function overflowExample(page: Page) {
  return page
    .locator(".x-example")
    .filter({ has: page.locator("winui-rich-text-block-overflow") })
    .first();
}

async function open(page: Page) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=light&page=RichTextBlock");
  await expect(page.locator("winui-rich-text-block-overflow").first()).toBeAttached();
}

/** The flow runs on the frame after the blocks are bound; wait until every container holds text. */
async function waitForFlow(page: Page) {
  await page.waitForFunction(() => {
    const example = [...document.querySelectorAll(".x-example")].find((candidate) =>
      candidate.querySelector("winui-rich-text-block-overflow"),
    ) as HTMLElement | undefined;
    const master = example?.querySelector("winui-rich-text-block") as FlowElement | undefined;
    if (!master?.hasAttribute("overflow-flowing")) return false;
    const containers = [
      master,
      ...[...(example?.querySelectorAll("winui-rich-text-block-overflow") ?? [])],
    ] as FlowElement[];
    return containers.every(
      (element) =>
        (element.renderRoot.querySelector(".overflow-content")?.textContent ?? "").trim().length >
        0,
    );
  });
}

test("the overflow example links a master with two overflow containers", async ({ page }) => {
  await open(page);
  const example = overflowExample(page);
  await expect(example.locator(".x-unknown")).toHaveCount(0);
  await expect(example.locator("winui-rich-text-block")).toHaveCount(1);
  await expect(example.locator("winui-rich-text-block-overflow")).toHaveCount(2);
});

test("the master flows its text across the chain and trims the last container", async ({
  page,
}) => {
  await open(page);
  await waitForFlow(page);
  const state = await page.evaluate(() => {
    const example = [...document.querySelectorAll(".x-example")].find((candidate) =>
      candidate.querySelector("winui-rich-text-block-overflow"),
    ) as HTMLElement;
    const master = example.querySelector("winui-rich-text-block") as FlowElement;
    const containers = [
      master,
      ...[...example.querySelectorAll("winui-rich-text-block-overflow")],
    ] as FlowElement[];
    const normalize = (value: string) => value.replace(/\s+/g, " ").trim();
    const slice = (element: FlowElement) =>
      normalize(element.renderRoot.querySelector(".overflow-content")?.textContent ?? "");
    const original = normalize(master.textContent ?? "");
    const slices = containers.map(slice);
    return {
      flowing: master.hasAttribute("overflow-flowing"),
      sliceLengths: slices.map((text) => text.length),
      startsCorrectly: slices[0].startsWith("Linked text containers"),
      isPrefix: original.startsWith(slices.join(" ")),
      originalLength: original.length,
      concatenatedLength: slices.join(" ").length,
      trimmed: containers.map((element) => element.hasAttribute("is-text-trmed")),
    };
  });
  expect(state.flowing).toBe(true);
  expect(state.sliceLengths.every((length) => length > 0)).toBe(true);
  expect(state.startsCorrectly).toBe(true);
  // The slices are consecutive: together they are the original text up to the trimmed tail.
  expect(state.isPrefix).toBe(true);
  expect(state.concatenatedLength).toBeLessThan(state.originalLength);
  expect(state.trimmed).toEqual([false, false, true]);
});

test("narrowing the chain re-flows the text from the same source", async ({ page }) => {
  await open(page);
  await waitForFlow(page);
  const read = () =>
    page.evaluate(() => {
      const example = [...document.querySelectorAll(".x-example")].find((candidate) =>
        candidate.querySelector("winui-rich-text-block-overflow"),
      ) as HTMLElement;
      const master = example.querySelector("winui-rich-text-block") as FlowElement;
      const containers = [
        master,
        ...[...example.querySelectorAll("winui-rich-text-block-overflow")],
      ] as FlowElement[];
      const normalize = (value: string) => value.replace(/\s+/g, " ").trim();
      const slices = containers.map((element) =>
        normalize(element.renderRoot.querySelector(".overflow-content")?.textContent ?? ""),
      );
      return {
        width: containers[0].clientWidth,
        sliceLengths: slices.map((text) => text.length),
        concatenatedLength: slices.join(" ").length,
        isPrefix: normalize(master.textContent ?? "").startsWith(slices.join(" ")),
        trimmed: containers.map((element) => element.hasAttribute("is-text-trmed")),
      };
    });
  const before = await read();
  // BlockLayoutEngine re-flows on resize: narrowing the grid must redistribute the same text.
  await page.evaluate(() => {
    const example = [...document.querySelectorAll(".x-example")].find((candidate) =>
      candidate.querySelector("winui-rich-text-block-overflow"),
    ) as HTMLElement;
    example.querySelector<HTMLElement>(".x-grid")!.style.width = "480px";
  });
  // The narrower containers hold less text, so the re-flow changes what the chain carries.
  await page.waitForFunction((previous) => {
    const example = [...document.querySelectorAll(".x-example")].find((candidate) =>
      candidate.querySelector("winui-rich-text-block-overflow"),
    ) as HTMLElement;
    const master = example.querySelector("winui-rich-text-block") as FlowElement;
    const containers = [
      master,
      ...[...example.querySelectorAll("winui-rich-text-block-overflow")],
    ] as FlowElement[];
    const total = containers
      .map((element) =>
        (element.renderRoot.querySelector(".overflow-content")?.textContent ?? "").trim(),
      )
      .join(" ").length;
    return total !== previous;
  }, before.concatenatedLength);
  const after = await read();
  expect(after.width).toBeLessThan(before.width);
  expect(after.sliceLengths).not.toEqual(before.sliceLengths);
  expect(after.sliceLengths.every((length) => length > 0)).toBe(true);
  expect(after.isPrefix).toBe(true);
  expect(after.trimmed).toEqual([false, false, true]);
});
