import { test, expect, type Page } from "@playwright/test";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

type StatePair = { light: Record<string, string>; dark: Record<string, string> };
type StateEntry = {
  name: string;
  activate: Record<string, boolean>;
  parts: Record<string, StatePair>;
};
type ControlStates = { target: string; states: StateEntry[] };

const stateExpected = JSON.parse(
  fs.readFileSync(fileURLToPath(new URL("./state-expected.json", import.meta.url)), "utf8"),
) as { controls: Record<string, ControlStates> };

const oklabToRgb = (L: number, a: number, b: number) => {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const to = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
  return [
    Math.round(
      Math.min(1, Math.max(0, to(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s))) * 255,
    ),
    Math.round(
      Math.min(1, Math.max(0, to(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s))) * 255,
    ),
    Math.round(
      Math.min(1, Math.max(0, to(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s))) * 255,
    ),
  ];
};

const parseColor = (value: string) => {
  // Linux Chromium serialises color-mix() in oklab; macOS uses color(srgb).
  const oklab = value.match(
    /oklab\(\s*([\d.]+)\s+(-?[\d.]+)\s+(-?[\d.]+)(?:\s*\/\s*([\d.]+))?\s*\)/,
  );
  if (oklab) {
    const [r, g, b] = oklabToRgb(Number(oklab[1]), Number(oklab[2]), Number(oklab[3]));
    return [r, g, b, oklab[4] ? Number(oklab[4]) : 1];
  }
  // color-mix() is serialised as color(srgb r g b / a) with components in 0..1.
  const srgb = value.match(/color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+))?\)/);
  if (srgb) {
    return [
      Math.round(Number(srgb[1]) * 255),
      Math.round(Number(srgb[2]) * 255),
      Math.round(Number(srgb[3]) * 255),
      srgb[4] ? Number(srgb[4]) : 1,
    ];
  }
  const numbers = (value.match(/[\d.]+/g) ?? []).map(Number);
  return [numbers[0], numbers[1], numbers[2], numbers.length > 3 ? numbers[3] : 1];
};

const expectColor = (actual: string, expected: string) => {
  const a = parseColor(actual);
  const e = parseColor(expected);
  expect(a[3], actual + " vs " + expected).toBeCloseTo(e[3], 2);
  // The RGB channels of a fully transparent colour are not observable; Chrome drops them.
  if (e[3] === 0) return;
  // Canvas quantises through 8-bit premultiplied alpha, so allow a unit of rounding per channel.
  for (let index = 0; index < 3; index += 1) {
    expect(Math.abs(a[index] - e[index]), actual + " vs " + expected).toBeLessThanOrEqual(2);
  }
};

const expected = JSON.parse(
  fs.readFileSync(fileURLToPath(new URL("./expected.json", import.meta.url)), "utf8"),
) as Record<string, number | number[]>;

async function mount(page: Page, tag: string, props: Record<string, string> = {}, text = "") {
  await page.evaluate(
    ({ tag, props, text }) => {
      const existing = document.querySelector("#probe");
      if (existing) existing.remove();
      const el = document.createElement(tag);
      el.id = "probe";
      for (const [name, value] of Object.entries(props)) el.setAttribute(name, value);
      if (text) el.textContent = text;
      document.body.append(el);
    },
    { tag, props, text },
  );
  await page.evaluate(async () => {
    const el = document.querySelector("#probe") as HTMLElement & {
      updateComplete?: Promise<unknown>;
    };
    if (el.updateComplete) await el.updateComplete;
    await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
  });
}

async function style(page: Page, selector: string | null, prop: string) {
  return page.evaluate(
    ({ selector, prop }) => {
      const host = document.querySelector("#probe") as HTMLElement;
      const pseudo = selector?.match(/::(?:after|before)$/)?.[0] ?? null;
      const base = pseudo ? selector!.slice(0, -pseudo.length) : selector;
      let el: HTMLElement | null = host;
      if (base) {
        const seen: Element[] = [];
        const collect = (root: ParentNode) => {
          seen.push(...root.querySelectorAll(base));
          for (const node of root.querySelectorAll("*")) {
            const shadow = (node as HTMLElement).shadowRoot;
            if (shadow) collect(shadow);
          }
        };
        if (host.shadowRoot) collect(host.shadowRoot);
        collect(host);
        el = (seen[0] as HTMLElement) ?? null;
      }
      if (!el) return null;
      const value = getComputedStyle(el, pseudo).getPropertyValue(prop);
      if (!value || !prop.includes("color") || prop === "background-image") return value;
      // Paint the colour to get engine-independent sRGB bytes; WebKit and Chromium
      // serialise color-mix()/oklab() differently.
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 1;
      const context = canvas.getContext("2d", { willReadFrequently: true })!;
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = value;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
      return `rgba(${r}, ${g}, ${b}, ${a / 255})`;
    },
    { selector, prop },
  );
}

function padding(value: unknown): number[] {
  const parts = value as number[];
  const [left, top, right, bottom] =
    parts.length === 1
      ? [parts[0], parts[0], parts[0], parts[0]]
      : parts.length === 2
        ? [parts[0], parts[1], parts[0], parts[1]]
        : [parts[0], parts[1], parts[2], parts[3]];
  return [top, right, bottom, left];
}

test.beforeEach(async ({ page }) => {
  await page.goto("/tests/fixture.html");
  await page.waitForFunction(() => customElements.get("winui-button") !== undefined);
});

test("the button family shares ButtonPadding", async ({ page }) => {
  for (const tag of [
    "winui-toggle-button",
    "winui-split-button",
    "winui-toggle-split-button",
    "winui-drop-down-button",
    "winui-repeat-button",
  ]) {
    await mount(page, tag, {}, "Go");
    expect(await style(page, ".primary, button, .root"), "").not.toBeUndefined();
  }

  await mount(page, "winui-toggle-button", {}, "Go");
  expect(await style(page, "button", "min-height")).toBe("32px");
  expect(await style(page, "button", "border-radius")).toBe("4px");

  await mount(page, "winui-split-button", {}, "Go");
  expect(await style(page, ".secondary", "width")).toBe("35px");
  expect(await style(page, ".primary", "padding")).toBe("6px 11px 7px");

  await mount(page, "winui-repeat-button", {}, "Go");
  expect(await style(page, "button", "padding")).toBe("5px 11px 6px");

  await mount(page, "winui-hyperlink-button", {}, "Docs");
  expect(await style(page, "a", "padding")).toBe("5px 11px 6px");
  expect(await style(page, "a", "text-decoration-line")).toBe("none");
});

test("check box and radio button keep their boxes", async ({ page }) => {
  await mount(page, "winui-checkbox", {}, "Check");
  expect(await style(page, ".box", "width")).toBe("20px");
  expect(await style(page, ".box", "height")).toBe("20px");

  await mount(page, "winui-radio-button", {}, "Radio");
  expect(await style(page, ".box", "width")).toBe("20px");
  expect(await style(page, ".ring", "border-radius")).toBe("50%");
  /* RadioButtonCheckGlyphSize is 12 (RadioButton_themeresources.xaml:179). */
  expect(await style(page, ".glyph", "width")).toBe("12px");
});

test("the text controls keep TextControlThemePadding", async ({ page }) => {
  await mount(page, "winui-text-box");
  expect(await style(page, ".root", "padding")).toBe("3px 6px 6px 10px");
  expect(await style(page, ".root", "min-height")).toBe("32px");

  await mount(page, "winui-password-box");
  expect(await style(page, "input", "padding")).toBe("3px 6px 6px 10px");
  expect(await style(page, ".reveal", "width")).toBe("30px");

  await mount(page, "winui-rich-edit-box");
  expect(await style(page, ".root", "padding")).toBe("3px 6px 6px 10px");
});

test("the type ramp", async ({ page }) => {
  const cases: Array<[string, string, string]> = [
    ["caption", "12px", "16px"],
    ["body", "14px", "20px"],
    ["body-large", "18px", "24px"],
    ["subtitle", "20px", "28px"],
    ["title", "28px", "36px"],
    ["title-large", "40px", "52px"],
  ];
  for (const [size, font, leading] of cases) {
    await mount(page, "winui-text-block", { size }, "Text");
    expect(await style(page, null, "font-size"), size).toBe(font);
    expect(await style(page, null, "line-height"), size).toBe(leading);
  }

  await mount(page, "winui-rich-text-block", {}, "Body");
  expect(await style(page, null, "font-weight")).toBe("400");
  expect(await style(page, null, "font-size")).toBe("14px");
});

test("app bar, command bar and their flyout", async ({ page }) => {
  await mount(page, "winui-app-bar-button", { icon: "Home", label: "Home" });
  expect(await style(page, "button", "min-height")).toBe("64px");
  expect(await style(page, ".icon", "font-size")).toBe("16px");
  expect(await style(page, ".label", "font-size")).toBe("12px");

  await mount(page, "winui-app-bar-button", { icon: "Home", label: "Home", compact: "" });
  /* IsCompact's Compact state hides the label and insets the hover pill (2,6,2,22), but never
     touches ContentRoot.MinHeight — AppBarButton_themeresources.xaml:148-159 — so the box stays
     at AppBarThemeMinHeight 64. Only LabelCollapsed and LabelOnRight drop to 48. */
  expect(await style(page, "button", "min-height")).toBe("64px");

  await mount(page, "winui-app-bar-separator");
  expect(await style(page, null, "width")).toBe("1px");

  await mount(page, "winui-command-bar");
  expect(await style(page, null, "min-height")).toBe("48px");

  await mount(page, "winui-command-bar-flyout", { hidden: "false" });
  expect(await paddingOf(page, null)).toEqual([0, 0, 0, 0]);
});

test("settings card, tile and selector bar", async ({ page }) => {
  await mount(page, "winui-settings-card", { heading: "App theme", description: "Select" });
  expect(await style(page, ".card", "min-height")).toBe("68px");
  expect(await style(page, ".card", "padding")).toBe("16px");

  await mount(page, "winui-tile", { heading: "Design", description: "Text" });
  expect(await style(page, null, "width")).toBe("232px");
  expect(await style(page, null, "height")).toBe("172px");
  expect(await style(page, "a", "padding")).toBe("24px");

  await mount(page, "winui-selector-bar-item", { icon: "clock" }, "Recent");
  expect(await style(page, "button", "border-radius")).toBe("16px");
  expect(await paddingOf(page, "button")).toEqual(padding([23, 5, 23, 6]));
});

test("small status controls", async ({ page }) => {
  await mount(page, "winui-pips-pager", { pages: "4", selected: "1" });
  // PipsPagerHorizontalOrientationButtonWidth/Height are 12x24; the pitch is the button box.
  expect(await style(page, ".pip", "width")).toBe("12px");
  expect(await style(page, ".pip", "height")).toBe("24px");
  expect(await style(page, ".pip", "font-size")).toBe("4px");
  expect(await style(page, ".pips", "gap")).toBe("normal");

  await mount(page, "winui-info-badge");
  expect(await style(page, ".badge", "min-width")).toBe("4px");
  expect(await style(page, ".badge", "min-height")).toBe("4px");

  await mount(page, "winui-info-badge", { value: "3" });
  expect(await style(page, ".badge", "min-height")).toBe("16px");
  expect(await style(page, ".badge", "font-size")).toBe("11px");

  await mount(page, "winui-pager-control", { "page-count": "3" });
  expect(await style(page, "button", "width")).toBe("40px");
  expect(await style(page, "button", "height")).toBe("40px");

  await mount(page, "winui-rating-control");
  expect(await style(page, null, "gap")).toBe("8px");
  expect(await style(page, "button", "font-size")).toBe("32px");
});

test("number box, suggest box, tree, items and flip view", async ({ page }) => {
  await mount(page, "winui-number-box", { "spin-button-placement-mode": "Inline" });
  expect(await style(page, null, "min-width")).toBe("120px");
  expect(await style(page, ".spin", "min-width")).toBe("32px");

  await mount(page, "winui-auto-suggest-box");
  expect(await style(page, ".list", "max-height")).toBe("374px");

  await mount(page, "winui-tree-view-item", { expandable: "" }, "Node");
  expect(await style(page, ".row", "min-height")).toBe("28px");

  await mount(page, "winui-items-repeater", { layout: "stack", spacing: "4" });
  expect(await style(page, ".items", "flex-direction")).toBe("column");

  await mount(page, "winui-flip-view");
  expect(await style(page, ".nav", "width")).toBe("16px");
  expect(await style(page, ".nav", "height")).toBe("38px");

  await mount(page, "winui-calendar-view", { value: "2026-11-15" });
  expect(await style(page, ".day", "width")).toBe("40px");
  expect(await style(page, ".day", "height")).toBe("40px");
});

test("swipe, pull to refresh and the material", async ({ page }) => {
  await mount(page, "winui-swipe-control");
  expect(await style(page, null, "min-height")).toBe("40px");

  await mount(page, "winui-pull-to-refresh");
  expect(await style(page, ".visualizer", "height")).toBe("100px");
  expect(await style(page, ".visualizer", "min-height")).toBe("80px");

  await mount(page, "winui-material", { kind: "mica" });
  expect(
    await page.evaluate(() => document.querySelector("#probe")?.classList.contains("winui-mica")),
  ).toBe(true);
});

async function paddingOf(page: Page, selector: string | null) {
  const out: number[] = [];
  for (const side of ["top", "right", "bottom", "left"]) {
    const value = await style(page, selector, "padding-" + side);
    out.push(Number.parseFloat(value ?? "NaN"));
  }
  return out;
}

test("popups open with PopupThemeTransition", async ({ page }) => {
  for (const tag of ["winui-date-picker", "winui-time-picker", "winui-calendar-date-picker"]) {
    await mount(page, tag);
    const timing = await page.evaluate(async () => {
      const el = document.querySelector("#probe") as HTMLElement & {
        shadowRoot: ShadowRoot;
        updateComplete: Promise<unknown>;
      };
      (el.shadowRoot.querySelector(".field") as HTMLElement).click();
      await el.updateComplete;
      const flyout = el.shadowRoot.querySelector(".flyout") as HTMLElement;
      const animation = flyout.getAnimations()[0];
      if (!animation) return null;
      const effect = animation.effect as KeyframeEffect;
      return {
        duration: effect.getTiming().duration,
        transform: effect.getKeyframes().map((frame) => frame.transform),
      };
    });
    expect(timing, tag).not.toBeNull();
    expect(timing!.duration, tag).toBe(250);
    expect(timing!.transform, tag).toEqual(["translateY(50px)", "translateY(0px)"]);
  }
});

test("the teaching tip and suggestion list share that entrance", async ({ page }) => {
  await mount(page, "winui-teaching-tip", { heading: "Tip" });
  const tip = await page.evaluate(async () => {
    const el = document.querySelector("#probe") as HTMLElement & {
      updateComplete: Promise<unknown>;
    };
    el.setAttribute("is-open", "");
    await el.updateComplete;
    const animation = el.getAnimations()[0];
    return animation ? (animation.effect as KeyframeEffect).getTiming().duration : null;
  });
  expect(tip).toBe(250);

  await mount(page, "winui-auto-suggest-box", { suggestions: "Alpha\nBeta" });
  const list = await page.evaluate(async () => {
    const el = document.querySelector("#probe") as HTMLElement & {
      shadowRoot: ShadowRoot;
      updateComplete: Promise<unknown>;
    };
    const input = el.shadowRoot.querySelector("input") as HTMLInputElement;
    input.value = "a";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    await el.updateComplete;
    const suggestion = el.shadowRoot.querySelector(".list") as HTMLElement | null;
    const animation = suggestion?.getAnimations()[0];
    return animation ? (animation.effect as KeyframeEffect).getTiming().duration : null;
  });
  expect(list).toBe(250);
});

test("controls with a BrushTransition fade their fill in 83ms", async ({ page }) => {
  /* The app-bar controls paint the BrushTransition on their InnerBorder stand-in (::before),
     the way AppBarButton_themeresources.xaml:354-358 paints it on AppBarButtonInnerBorder. */
  const controls = [
    ["winui-hyperlink-button", "a", null],
    ["winui-app-bar-button", "button", "::before"],
    ["winui-app-bar-toggle-button", "button", "::before"],
  ] as const;

  for (const [tag, selector, pseudo] of controls) {
    await mount(page, tag, {}, "Label");
    const duration = await page.evaluate(
      ([query, pseudo]) => {
        const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
        const el = host.shadowRoot.querySelector(query) as HTMLElement;
        return getComputedStyle(el, pseudo ?? undefined).transitionDuration;
      },
      [selector, pseudo] as const,
    );
    expect(duration, tag).toBe("0.083s");
  }
});

test("right-to-left reverses the row and mirrors directional glyphs", async ({ page }) => {
  await page.evaluate(() => {
    document.documentElement.dir = "rtl";
  });

  await mount(page, "winui-title-bar", { heading: "Gallery", "has-back": "" });
  const bar = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const root = host.shadowRoot;
    const rect = (selector: string) => root.querySelector(selector)!.getBoundingClientRect();
    return {
      backRightOfToggle: rect(".back").x > rect(".pane-toggle").x,
      transform: getComputedStyle(root.querySelector(".back svg")!).transform,
    };
  });
  expect(bar.transform).toBe("matrix(-1, 0, 0, 1, 0, 0)");
  expect(bar.backRightOfToggle).toBe(true);

  await mount(page, "winui-pager-control");
  const pager = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const root = host.shadowRoot;
    const rect = (selector: string) => root.querySelector(selector)!.getBoundingClientRect();
    return {
      firstRightOfLast: rect('[part="first"]').x > rect('[part="last"]').x,
      transform: getComputedStyle(root.querySelector('[part="first"] svg')!).transform,
    };
  });
  expect(pager.firstRightOfLast).toBe(true);
  expect(pager.transform).toBe("matrix(-1, 0, 0, 1, 0, 0)");
});

test("form controls submit, validate and reset", async ({ page }) => {
  const state = await page.evaluate(async () => {
    const form = document.createElement("form");
    form.innerHTML = `
      <winui-text-box name="q" required value="hello"></winui-text-box>
      <winui-checkbox name="agree" checked></winui-checkbox>
      <winui-checkbox name="off"></winui-checkbox>
      <winui-slider name="size" value="3"></winui-slider>
    `;
    document.body.append(form);
    const controls = [...form.querySelectorAll("*")] as Array<
      HTMLElement & { updateComplete: Promise<unknown> }
    >;
    await Promise.all(controls.map((control) => control.updateComplete));

    const data = new FormData(form);
    const box = form.querySelector("winui-text-box") as HTMLElement & {
      value: string;
      updateComplete: Promise<unknown>;
      checkValidity(): boolean;
      form: HTMLFormElement | null;
    };
    const collected = {
      q: data.get("q"),
      agree: data.get("agree"),
      off: data.get("off"),
      size: data.get("size"),
      associated: box.form === form,
    };

    box.value = "";
    await box.updateComplete;
    const invalid = !box.checkValidity();

    box.value = "changed";
    form.reset();
    await box.updateComplete;

    form.remove();
    return { collected, invalid, resetValue: box.value };
  });

  expect(state.collected).toEqual({
    q: "hello",
    agree: "on",
    off: null,
    size: "3",
    associated: true,
  });
  expect(state.invalid).toBe(true);
  expect(state.resetValue).toBe("hello");
});

test("forced colors map the accent and borders onto system colors", async ({ page }) => {
  await page.emulateMedia({ forcedColors: "active" });

  const system = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.cssText =
      "background: Highlight; color: HighlightText; border: 1px solid ButtonText;";
    document.body.append(probe);
    const style = getComputedStyle(probe);
    const colors = {
      highlight: style.backgroundColor,
      buttonText: style.borderTopColor,
    };
    probe.remove();
    return colors;
  });

  await mount(page, "winui-button", { appearance: "accent" }, "Accent");
  expectColor((await style(page, null, "background-color")) ?? "", system.highlight);

  await mount(page, "winui-checkbox", { checked: "" });
  const box = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    return getComputedStyle(host.shadowRoot.querySelector(".box")!).backgroundColor;
  });
  expectColor(box, system.highlight);

  await mount(page, "winui-text-box");
  const border = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    return getComputedStyle(host.shadowRoot.querySelector(".root")!).borderTopColor;
  });
  expectColor(border, system.buttonText);
});

test("the pane is acrylic and opens at SplitView's durations", async ({ page }) => {
  await mount(page, "winui-navigation-view");
  await page.evaluate(async () => {
    const nav = document.querySelector("#probe") as any;
    nav.open = false;
    await nav.updateComplete;
  });
  const closed = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const pane = host.shadowRoot.querySelector("nav")!;
    return {
      duration: getComputedStyle(host).transitionDuration,
      scheme: getComputedStyle(host).colorScheme,
      background: getComputedStyle(pane).backgroundColor,
    };
  });
  expect(closed.duration).toBe("0.1s");
  expect(closed.scheme).toBe("light dark");
  expect(closed.background).not.toBe("rgba(0, 0, 0, 0)");

  await page.evaluate(() => document.querySelector("#probe")!.setAttribute("open", ""));
  await page.waitForTimeout(250);
  const open = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement;
    const style = getComputedStyle(host);
    return {
      width: style.width,
      radius: style.borderStartEndRadius,
      duration: style.transitionDuration,
    };
  });
  expect(open.width).toBe("320px");
  expect(open.radius).toBe("8px");
  expect(open.duration).toBe("0.2s");
});

test("check box and toggle button cycle through three states", async ({ page }) => {
  await mount(page, "winui-checkbox", { "three-state": "" });
  const readBox = () =>
    page.evaluate(() => {
      const el = document.querySelector("#probe") as HTMLElement & {
        checked: boolean;
        indeterminate: boolean;
      };
      return {
        checked: el.checked,
        indeterminate: el.indeterminate,
        aria: el.getAttribute("aria-checked"),
      };
    });
  const clickBox = () =>
    page.evaluate(() => (document.querySelector("#probe") as HTMLElement).click());

  expect(await readBox()).toEqual({ checked: false, indeterminate: false, aria: "false" });
  await clickBox();
  expect(await readBox()).toEqual({ checked: true, indeterminate: false, aria: "true" });
  await clickBox();
  expect(await readBox()).toEqual({ checked: false, indeterminate: true, aria: "mixed" });
  await clickBox();
  expect(await readBox()).toEqual({ checked: false, indeterminate: false, aria: "false" });

  await mount(page, "winui-toggle-button", { "three-state": "" });
  const readButton = () =>
    page.evaluate(() => {
      const el = document.querySelector("#probe") as HTMLElement & {
        checked: boolean;
        indeterminate: boolean;
        shadowRoot: ShadowRoot;
      };
      return {
        checked: el.checked,
        indeterminate: el.indeterminate,
        pressed: el.shadowRoot.querySelector("button")!.getAttribute("aria-pressed"),
      };
    });
  const clickButton = () =>
    page.evaluate(() =>
      (
        (
          document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot }
        ).shadowRoot.querySelector("button") as HTMLElement
      ).click(),
    );

  await clickButton();
  expect(await readButton()).toEqual({ checked: true, indeterminate: false, pressed: "true" });
  await clickButton();
  expect(await readButton()).toEqual({ checked: false, indeterminate: true, pressed: "mixed" });
  await clickButton();
  expect(await readButton()).toEqual({ checked: false, indeterminate: false, pressed: "false" });

  await mount(page, "winui-checkbox");
  await page.evaluate(() => (document.querySelector("#probe") as HTMLElement).click());
  await page.evaluate(() => (document.querySelector("#probe") as HTMLElement).click());
  const twoState = await page.evaluate(() => {
    const el = document.querySelector("#probe") as HTMLElement & {
      checked: boolean;
      indeterminate: boolean;
    };
    return { checked: el.checked, indeterminate: el.indeterminate };
  });
  expect(twoState).toEqual({ checked: false, indeterminate: false });
});

test("an expandable settings card animates like Expander", async ({ page }) => {
  await mount(page, "winui-settings-card", { expandable: "", heading: "Sound" });
  await page.evaluate(() => {
    const card = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const child = document.createElement("div");
    child.setAttribute("slot", "children");
    child.textContent = "Enable Spatial Audio";
    card.append(child);
  });

  const timing = async () =>
    page.evaluate(async () => {
      const card = document.querySelector("#probe") as HTMLElement & {
        shadowRoot: ShadowRoot;
        updateComplete: Promise<unknown>;
      };
      (card.shadowRoot.querySelector(".chevron") as HTMLElement).click();
      await card.updateComplete;
      const children = card.shadowRoot.querySelector(".children") as HTMLElement;
      const animation = children.getAnimations()[0];
      return animation ? (animation.effect as KeyframeEffect).getTiming().duration : null;
    });

  expect(await timing()).toBe(333);
  expect(await timing()).toBe(167);
});

test("a content dialog opens with the popup transition", async ({ page }) => {
  await mount(page, "winui-content-dialog", { heading: "Delete?" });
  const timing = await page.evaluate(async () => {
    const dialog = document.querySelector("#probe") as HTMLElement & {
      shadowRoot: ShadowRoot;
      updateComplete: Promise<unknown>;
    };
    dialog.removeAttribute("hidden");
    await dialog.updateComplete;
    const surface = dialog.shadowRoot.querySelector(".surface") as HTMLElement;
    const animation = surface.getAnimations()[0];
    return animation ? (animation.effect as KeyframeEffect).getTiming().duration : null;
  });
  expect(timing).toBe(250);
});

test("the navigation selection indicator plays NavigationView's keyframes", async ({ page }) => {
  await mount(page, "winui-navigation-view", { "is-settings-visible": "false" });
  await page.evaluate(async () => {
    const nav = document.querySelector("#probe") as HTMLElement & {
      selected: string;
      updateComplete: Promise<unknown>;
    };
    for (const value of ["home", "other"]) {
      const item = document.createElement("winui-navigation-item");
      item.setAttribute("value", value);
      item.textContent = value;
      nav.append(item);
    }
    nav.selected = "home";
    await nav.updateComplete;
    nav.selected = "other";
    await nav.updateComplete;
  });

  const state = await page.evaluate(() =>
    [...document.querySelectorAll("#probe winui-navigation-item")].map((item) => {
      const element = item as HTMLElement & { selected: boolean; shadowRoot: ShadowRoot };
      const indicator = element.shadowRoot.querySelector(".indicator") as HTMLElement;
      return {
        selected: element.selected,
        animations: indicator.getAnimations().map((animation) => {
          const effect = animation.effect as KeyframeEffect;
          return {
            duration: effect.getTiming().duration,
            keyframes: effect.getKeyframes().map((frame) => ({
              offset: frame.offset,
              easing: frame.easing,
              translate: (frame as unknown as { translate?: string }).translate,
              scale: (frame as unknown as { scale?: string }).scale,
              origin: (frame as unknown as { transformOrigin?: string }).transformOrigin,
              opacity: (frame as unknown as { opacity?: string | number }).opacity,
            })),
          };
        }),
      };
    }),
  );

  expect(state.map((item) => item.selected)).toEqual([false, true]);
  const outgoing = state[0].animations;
  const incoming = state[1].animations;
  expect(outgoing.map((animation) => animation.duration)).toEqual([600, 600, 200, 600]);
  expect(incoming.map((animation) => animation.duration)).toEqual([600, 600, 200]);

  // Offset holds then steps at 0.333, Scale.Y stretches to travel/16 + 1, and the outgoing
  // bar fades on the second curve after 0.333. A keyframe's easing eases the segment leaving
  // it, so the step sits on the first translate keyframe, the origin step on the first origin
  // keyframe, and the fade curve on the 0.333 opacity keyframe.
  expect(outgoing[0].keyframes.map((frame) => frame.offset)).toEqual([null, 0.333, null]);
  expect(outgoing[0].keyframes[0].easing).toBe("steps(1)");
  expect(outgoing[0].keyframes[1].translate).toContain("40");
  expect(outgoing[1].keyframes[1].scale).toContain("3.5");
  expect(outgoing[1].keyframes[1].easing).toBe("cubic-bezier(0.1, 0.9, 0.2, 1)");
  expect(outgoing[2].keyframes[0].easing).toBe("steps(1)");
  expect(outgoing[2].keyframes[1].origin).toContain("16px");
  expect(outgoing[3].keyframes[1].easing).toBe("cubic-bezier(0.1, 0.9, 0.2, 1)");
  expect(outgoing[3].keyframes[2].opacity).toBe("0");

  expect(incoming[0].keyframes[0].translate).toContain("-40");
  expect(incoming[0].keyframes[1].translate).toContain("0");
});

test("pull to refresh plays RefreshVisualizer's scale and rotation", async ({ page }) => {
  await mount(page, "winui-pull-to-refresh");
  const state = await page.evaluate(async () => {
    const host = document.querySelector("#probe") as HTMLElement & {
      refreshing: boolean;
      updateComplete: Promise<unknown>;
      shadowRoot: ShadowRoot;
    };
    host.refreshing = true;
    await host.updateComplete;

    const bar = host.shadowRoot.querySelector("winui-progress-bar") as HTMLElement;
    const indicator = host.shadowRoot.querySelector(".indicator") as HTMLElement;
    const durations = (element: HTMLElement) =>
      element
        .getAnimations()
        .map((animation) => (animation.effect as KeyframeEffect).getTiming().duration);
    const scale = durations(bar);
    const rotation = durations(indicator);
    const infinite = indicator
      .getAnimations()
      .some(
        (animation) => (animation.effect as KeyframeEffect).getTiming().iterations === Infinity,
      );

    host.refreshing = false;
    await host.updateComplete;
    return { scale, rotation, infinite, stopped: indicator.getAnimations().length };
  });

  expect(state.scale).toContain(300);
  expect(state.rotation).toContain(500);
  expect(state.infinite).toBe(true);
  expect(state.stopped).toBe(0);
});

test("the check box draws the check and indeterminate glyphs", async ({ page }) => {
  await mount(page, "winui-checkbox", { checked: "" });
  const checked = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const check = host.shadowRoot.querySelector(".check") as HTMLElement;
    const dash = host.shadowRoot.querySelector(".dash") as HTMLElement;
    return {
      check: check.querySelector("svg") !== null,
      size: getComputedStyle(check.querySelector("svg")!).width,
      dash: getComputedStyle(dash.querySelector("svg")!).display,
    };
  });
  expect(checked.check).toBe(true);
  expect(checked.size).toBe("12px");
  expect(checked.dash).toBe("none");

  await mount(page, "winui-checkbox", { indeterminate: "" });
  const mixed = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    return {
      dash: host.shadowRoot.querySelector(".dash svg") !== null,
      mixed: host.getAttribute("aria-checked"),
    };
  });
  expect(mixed.dash).toBe(true);
});

test("winui-icon draws the built-in table until a set is named", async ({ page }) => {
  await mount(page, "winui-icon", { name: "Home" });
  const builtIn = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    return {
      path: host.shadowRoot.querySelector(".icon svg path")?.getAttribute("d")?.length ?? 0,
      size: getComputedStyle(host).width,
    };
  });
  expect(builtIn.path).toBeGreaterThan(10);
  expect(builtIn.size).toBe("20px");

  await mount(page, "winui-icon", { name: "not-a-glyph" });
  const missing = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    return host.shadowRoot.querySelector(".icon svg path");
  });
  expect(missing).toBeNull();

  await mount(page, "winui-icon", {
    name: "TestGlyph",
    set: "/tests/fixtures/iconset",
    size: "16",
  });
  await page.waitForFunction(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    return host.shadowRoot.querySelector(".icon svg path")?.getAttribute("d") === "M2 2h20v20H2z";
  });
  const generated = await page.evaluate(() => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    return {
      d: host.shadowRoot.querySelector(".icon svg path")?.getAttribute("d"),
      size: getComputedStyle(host).width,
    };
  });
  expect(generated).toEqual({ d: "M2 2h20v20H2z", size: "16px" });
});

test("a compact group opens its children in a flyout", async ({ page }) => {
  await mount(page, "winui-navigation-view");
  await page.evaluate(async () => {
    const nav = document.querySelector("#probe") as HTMLElement & {
      open: boolean;
      updateComplete: Promise<unknown>;
    };
    nav.open = false;
    nav.innerHTML = `
      <winui-navigation-item value="group" icon="Library" expandable>
        Group
        <winui-navigation-item slot="children" value="child">Child</winui-navigation-item>
      </winui-navigation-item>
    `;
    await nav.updateComplete;
  });

  await page.evaluate(() =>
    (
      document
        .querySelector("#probe winui-navigation-item")!
        .shadowRoot!.querySelector("button") as HTMLElement
    ).click(),
  );
  await page.waitForSelector("[data-nav-flyout]");

  const opened = await page.evaluate(() => {
    const nav = document.querySelector("#probe")!;
    const flyout = document.querySelector("[data-nav-flyout]") as HTMLElement;
    return {
      paneOpen: nav.hasAttribute("open"),
      children: flyout.querySelectorAll("winui-navigation-item").length,
      left: flyout.style.left,
    };
  });
  expect(opened.paneOpen).toBe(false);
  expect(opened.children).toBe(1);
  expect(opened.left).not.toBe("");

  await page.evaluate(() =>
    (
      document
        .querySelector("[data-nav-flyout] winui-navigation-item")!
        .shadowRoot!.querySelector("button") as HTMLElement
    ).click(),
  );
  const selected = await page.evaluate(() => ({
    selected: (document.querySelector("#probe") as HTMLElement & { selected: string }).selected,
    flyout: document.querySelector("[data-nav-flyout]"),
  }));
  expect(selected.selected).toBe("child");
  expect(selected.flyout).toBeNull();
});

test("the group header appears only in the open pane", async ({ page }) => {
  await mount(page, "winui-navigation-view");
  await page.evaluate(async () => {
    const nav = document.querySelector("#probe") as HTMLElement & {
      open: boolean;
      updateComplete: Promise<unknown>;
    };
    nav.open = false;
    nav.innerHTML = "<winui-navigation-header>Controls</winui-navigation-header>";
    await nav.updateComplete;
  });
  const height = () =>
    page.evaluate(() => {
      const header = document.querySelector("#probe winui-navigation-header") as HTMLElement;
      return (header.shadowRoot!.querySelector(".inner") as HTMLElement).getBoundingClientRect()
        .height;
    });
  expect(await height()).toBe(0);

  await page.evaluate(() => document.querySelector("#probe")!.setAttribute("open", ""));
  await page.waitForTimeout(300);
  expect(await height()).toBe(40);
});

test("the navigation pane keeps its source metrics", async ({ page }) => {
  await mount(page, "winui-navigation-view");
  await page.evaluate(async () => {
    const nav = document.querySelector("#probe") as HTMLElement & {
      open: boolean;
      updateComplete: Promise<unknown>;
    };
    nav.open = false;
    nav.innerHTML = `
      <winui-navigation-item value="home" icon="Home">Home</winui-navigation-item>
      <winui-navigation-header>Controls</winui-navigation-header>
    `;
    await nav.updateComplete;
    await Promise.all(nav.getAnimations().map((animation) => animation.finished.catch(() => null)));
  });

  const compact = await page.evaluate(() => {
    const nav = document.querySelector("#probe") as HTMLElement;
    const item = nav.querySelector("winui-navigation-item") as HTMLElement & {
      shadowRoot: ShadowRoot;
    };
    const button = item.shadowRoot.querySelector("button") as HTMLElement;
    const indicator = item.shadowRoot.querySelector(".indicator") as HTMLElement;
    const style = getComputedStyle(button);
    return {
      pane: Math.round(nav.getBoundingClientRect().width),
      button: [
        Math.round(button.getBoundingClientRect().width),
        Math.round(button.getBoundingClientRect().height),
      ],
      margin: style.margin,
      radius: style.borderRadius,
      indicator: [
        Math.round(indicator.getBoundingClientRect().width),
        Math.round(indicator.getBoundingClientRect().height),
      ],
      indicatorRadius: getComputedStyle(indicator).borderRadius,
      header: Math.round(
        (
          nav
            .querySelector("winui-navigation-header")!
            .shadowRoot!.querySelector(".inner") as HTMLElement
        ).getBoundingClientRect().height,
      ),
    };
  });
  expect(compact).toEqual({
    pane: 48,
    button: [40, 36],
    margin: "2px 4px",
    radius: "4px",
    indicator: [3, 16],
    indicatorRadius: "2px",
    header: 0,
  });

  await page.evaluate(() => document.querySelector("#probe")!.setAttribute("open", ""));
  await page.waitForTimeout(250);
  const open = await page.evaluate(() => {
    const nav = document.querySelector("#probe") as HTMLElement;
    const item = nav.querySelector("winui-navigation-item") as HTMLElement & {
      shadowRoot: ShadowRoot;
    };
    const button = item.shadowRoot.querySelector("button") as HTMLElement;
    const header = nav
      .querySelector("winui-navigation-header")!
      .shadowRoot!.querySelector(".inner") as HTMLElement;
    return {
      pane: Math.round(nav.getBoundingClientRect().width),
      button: [
        Math.round(button.getBoundingClientRect().width),
        Math.round(button.getBoundingClientRect().height),
      ],
      header: Math.round(header.getBoundingClientRect().height),
    };
  });
  expect(open.pane).toBe(320);
  expect(Math.abs(open.button[0] - 312)).toBeLessThanOrEqual(1);
  expect(open.button[1]).toBe(36);
  expect(open.header).toBe(40);
});

const readComputed = (page: Page, inner: boolean) =>
  page.evaluate((useInner) => {
    const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
    const element = useInner ? host.shadowRoot.querySelector("button")! : host;
    const style = getComputedStyle(element);
    return {
      bg: style.backgroundColor,
      color: style.color,
      top: style.borderTopColor,
      right: style.borderRightColor,
      bottom: style.borderBottomColor,
      left: style.borderLeftColor,
    };
  }, inner);

type State = { name: string; light: Record<string, string>; dark: Record<string, string> };

const stateOf = (control: string, name: string): State | undefined =>
  stateExpected.controls[control]?.states.find((state) => state.name === name);

const assertState = async (
  page: Page,
  control: string,
  name: string,
  theme: "light" | "dark",
  inner: boolean,
) => {
  const values = stateOf(control, name)?.[theme] ?? {};
  const computed = await readComputed(page, inner);
  for (const [property, expectedValue] of Object.entries(values)) {
    if (property === "background-color") expectColor(computed.bg, expectedValue);
    else if (property === "color") expectColor(computed.color, expectedValue);
    else if (property === "border-color") {
      for (const side of [computed.top, computed.right, computed.bottom, computed.left]) {
        expectColor(side, expectedValue);
      }
    } else {
      // A new property in the fixture must get a comparison, not be skipped.
      throw new Error("unhandled state property: " + property);
    }
  }
};

const stateHosts: Record<string, string> = {
  Button: "winui-button",
  RepeatButton: "winui-repeat-button",
  ToggleButton: "winui-toggle-button",
  CheckBox: "winui-checkbox",
  RadioButton: "winui-radio-button",
  ToggleSwitch: "winui-toggle-switch",
  HyperlinkButton: "winui-hyperlink-button",
};

const readPart = (page: Page, control: string, part: string) => {
  const target = stateExpected.controls[control].target;
  if (!target) return part || null;
  if (part.startsWith("::")) return `${target}${part}`;
  return part ? `${target} ${part}` : target;
};

const gradientParts = (value: string) => {
  // Engines serialise the default axis as "to bottom", "180deg" or nothing.
  const angle = value.includes("to top")
    ? 0
    : value.includes("to bottom")
      ? 180
      : value.includes("deg")
        ? Number(value.match(/linear-gradient\(([\d.]+)deg/)?.[1])
        : 180;
  const stops = [...value.matchAll(/(rgba?\([^)]*\)|color\(srgb[^)]*\))\s+([\d.]+)%/g)].map(
    (match) => ({ color: match[1], offset: Number(match[2]) }),
  );
  return { angle, stops };
};

const expectGradient = (actual: string, expected: string) => {
  const a = gradientParts(actual);
  const e = gradientParts(expected);
  expect(a.angle, actual).toBe(e.angle);
  expect(a.stops.length, actual).toBe(e.stops.length);
  a.stops.forEach((stop, index) => {
    expectColor(stop.color, e.stops[index].color);
    expect(stop.offset).toBeCloseTo(e.stops[index].offset, 1);
  });
};

const expectNumbers = (actual: string, expected: string) => {
  const a = (actual.match(/[\d.-]+/g) ?? []).map(Number);
  const e = (expected.match(/[\d.-]+/g) ?? []).map(Number);
  expect(a).toEqual(e);
};

const assertParts = async (
  page: Page,
  control: string,
  state: StateEntry,
  theme: "light" | "dark",
) => {
  for (const [part, pair] of Object.entries(state.parts)) {
    const selector = readPart(page, control, part);
    for (const [property, lightValue] of Object.entries(pair.light)) {
      // The generator writes a single value when the dark theme resolves to the same colour
      // or does not resolve at all, so the dark expectation falls back to the light one.
      const expectedValue = theme === "light" ? lightValue : (pair.dark[property] ?? lightValue);
      const actual = await style(
        page,
        selector,
        property === "border-color" ? "border-top-color" : property,
      );
      expect(actual, `${control} ${state.name} ${part} ${property}`).not.toBeNull();
      if (property === "background-image") expectGradient(actual ?? "", expectedValue);
      else if (property === "margin" || property === "padding")
        expectNumbers(actual ?? "", expectedValue);
      else if (
        property === "justify-self" ||
        property === "background-origin" ||
        property.startsWith("--")
      )
        expect(actual, `${control} ${state.name} ${part} ${property}`).toBe(expectedValue);
      else expectColor(actual ?? "", expectedValue);
    }
    for (const property of Object.keys(pair.dark)) {
      if (property in pair.light) continue;
      throw new Error(
        `${control} ${state.name} ${part}: dark-only property ${property} has no light value`,
      );
    }
  }
};

for (const [control, tag] of Object.entries(stateHosts)) {
  for (const state of stateExpected.controls[control].states) {
    test(`${control} ${state.name} state matches its template`, async ({ page }) => {
      const props: Record<string, string> = {};
      for (const name of ["checked", "indeterminate", "disabled", "dragging"]) {
        if (state.activate[name]) props[name] = "";
      }
      await mount(page, tag, props, "Label");
      await page.evaluate(() => {
        const host = document.querySelector("#probe") as HTMLElement & { shadowRoot: ShadowRoot };
        const style = document.createElement("style");
        style.textContent =
          "*, ::before, ::after { transition-duration: 0s !important; animation-duration: 0s !important; }";
        host.shadowRoot.append(style);
      });
      await page.mouse.up().catch(() => {});
      await page.mouse.move(640, 600);
      await page.waitForTimeout(250);

      const target = stateExpected.controls[control].target;
      const controlSelector = target ? `#probe ${target}` : "#probe";
      if (state.activate.hover || state.activate.active) {
        await page.hover(controlSelector);
        await page.waitForTimeout(150);
      } else {
        await page.mouse.move(640, 600);
      }
      if (state.activate.active) {
        const box = (await page.locator(controlSelector).boundingBox())!;
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await page.waitForTimeout(150);
      }

      await assertParts(page, control, state, "light");

      await page.evaluate(() => {
        document.documentElement.dataset.theme = "dark";
      });
      await page.waitForTimeout(350);
      await assertParts(page, control, state, "dark");

      if (state.activate.active) await page.mouse.up();
      await page.evaluate(() => {
        document.documentElement.dataset.theme = "light";
      });
    });
  }
}
