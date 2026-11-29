import { test, expect, type Page } from "@playwright/test";

const cases = [
  { theme: "light", page: "home" },
  { theme: "light", page: "all" },
  { theme: "light", page: "settings" },
  { theme: "dark", page: "home" },
  { theme: "dark", page: "all" },
  { theme: "dark", page: "settings" },
];

async function open(page: Page, theme: string, value: string) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto("/index.html?w=1200&h=800&theme=" + theme);
  await page.waitForFunction(() => customElements.get("winui-tile") !== undefined);
  await page.waitForTimeout(500);
  if (value !== "home") {
    await page.evaluate((name) => {
      const item = [...document.querySelectorAll("winui-navigation-item")].find(
        (node) => (node as HTMLElement & { value: string }).value === name,
      ) as HTMLElement & { shadowRoot: ShadowRoot };
      item.shadowRoot.querySelector<HTMLButtonElement>("button")!.click();
    }, value);
    await page.waitForTimeout(500);
  }
}

for (const item of cases) {
  test("text contrast on " + item.page + " " + item.theme, async ({ page }) => {
    await open(page, item.theme, item.page);
    const failures = await page.evaluate(() => {
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 1;
      const context = canvas.getContext("2d", { willReadFrequently: true })!;
      const parse = (value: string) => {
        context.clearRect(0, 0, 1, 1);
        context.fillStyle = value;
        context.fillRect(0, 0, 1, 1);
        const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
        return [r, g, b, a / 255] as const;
      };
      const over = (top: readonly number[], bottom: readonly number[]) => {
        const a = top[3] + bottom[3] * (1 - top[3]);
        if (a === 0) return [0, 0, 0, 0] as const;
        return [
          (top[0] * top[3] + bottom[0] * bottom[3] * (1 - top[3])) / a,
          (top[1] * top[3] + bottom[1] * bottom[3] * (1 - top[3])) / a,
          (top[2] * top[3] + bottom[2] * bottom[3] * (1 - top[3])) / a,
          a,
        ] as const;
      };
      const light = (value: readonly number[]) => {
        const channel = (v: number) => {
          const s = v / 255;
          return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
        };
        return 0.2126 * channel(value[0]) + 0.7152 * channel(value[1]) + 0.0722 * channel(value[2]);
      };
      const ratio = (a: readonly number[], b: readonly number[]) => {
        const l1 = light(a);
        const l2 = light(b);
        return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      };
      const solid = parse(
        getComputedStyle(document.documentElement).getPropertyValue("--winui-solid-base") ||
          "#ffffff",
      );
      const failures: Array<Record<string, unknown>> = [];
      const walk = (root: ParentNode) => {
        for (const element of root.querySelectorAll("*")) {
          const html = element as HTMLElement;
          if (html.shadowRoot) walk(html.shadowRoot);
          const direct = [...element.childNodes].some(
            (node) =>
              node.nodeType === Node.TEXT_NODE && (node.textContent ?? "").trim().length > 0,
          );
          if (!direct) continue;
          const rect = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          if (
            rect.width === 0 ||
            rect.height === 0 ||
            style.visibility === "hidden" ||
            style.opacity === "0"
          )
            continue;
          if (element.closest("[aria-hidden=true]") || html.closest(":disabled")) continue;
          const background = style.backgroundImage !== "none";
          if (background) continue;
          let below: readonly number[] = solid;
          const layers: Array<readonly number[]> = [];
          for (let node: Element | null = element; node; node = node.parentElement) {
            const own = getComputedStyle(node).backgroundColor;
            const parsed = parse(own);
            if (parsed[3] > 0) layers.push(parsed);
            if (node === document.body) break;
          }
          for (const layer of layers.reverse()) below = over(layer, below);
          const colour = parse(style.color);
          const value = ratio(over(colour, below), below);
          const size = parseFloat(style.fontSize);
          const weight = parseInt(style.fontWeight, 10) || 400;
          const large = size >= 24 || (size >= 18.66 && weight >= 700);
          if (value < (large ? 3 : 4.5)) {
            failures.push({
              text: (element.textContent ?? "").trim().slice(0, 40),
              ratio: Math.round(value * 100) / 100,
              size,
              weight,
              class: html.className,
            });
          }
        }
      };
      walk(document.body);
      return failures;
    });
    expect(failures, JSON.stringify(failures.slice(0, 8), null, 1)).toEqual([]);
  });
}
