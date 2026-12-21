import { assetUrl } from "./base.js";
import { renderCopyButton } from "./code-presenter.js";
import { div, frame, resourceKey, str, type XbfNode } from "./xaml/node.js";

function caption(value: string): HTMLElement {
  const el = document.createElement("winui-text-block");
  el.setAttribute("size", "caption");
  el.style.alignSelf = "center";
  el.textContent = value;
  return el;
}

const EXAMPLE_SIZE: Record<string, string> = {
  CaptionTextBlockStyle: "caption",
  BodyTextBlockStyle: "body",
  BodyStrongTextBlockStyle: "body-strong",
  BodyLargeTextBlockStyle: "body-large",
  BodyLargeStrongTextBlockStyle: "body-large",
  SubtitleTextBlockStyle: "subtitle",
  TitleTextBlockStyle: "title",
  TitleLargeTextBlockStyle: "title-large",
  DisplayTextBlockStyle: "display",
};

/** TypographyControl.xaml: the five-column type-ramp row and its resource CopyButton. */
export function renderTypographyControl(node: XbfNode): HTMLElement {
  const outer = div("x-grid x-typography-control");
  outer.style.minHeight = "68px";
  frame(node, outer);
  const inner = div("x-grid");
  inner.style.minHeight = "68px";
  inner.style.padding = "12px 0";
  inner.style.gridTemplateColumns = "272px 136px 112px 194px auto";
  /* TypographyControl.xaml binds the UserControl Background to its inner card Grid. */
  inner.style.background = outer.style.background;
  outer.style.removeProperty("background");
  // ControlCornerRadius is 4px in the shared control resources.
  inner.style.borderRadius = "4px";

  const example = caption(str(node, "Example"));
  example.setAttribute("size", EXAMPLE_SIZE[resourceKey(node, "ExampleStyle")] ?? "body");
  example.setAttribute("font-weight", str(node, "Weight") || "400");
  example.style.marginInlineStart = "16px";
  const variable = caption(str(node, "VariableFont"));
  variable.style.gridColumn = "2";
  const size = caption(str(node, "SizeLineHeight"));
  size.style.gridColumn = "3";
  const resource = caption(str(node, "ResourceName"));
  resource.style.gridColumn = "4";
  resource.setAttribute("font-family", "Consolas, ui-monospace, monospace");
  resource.style.userSelect = "text";
  const copy = renderCopyButton({
    t: "CopyButton",
    p: { Content: "\uE8C8", ToolTip: "Copy to clipboard" },
    c: [],
  });
  copy.style.gridColumn = "5";
  copy.style.margin = "4px 8px 0 4px";
  copy.addEventListener("click", () => {
    void navigator.clipboard?.writeText(str(node, "ResourceName")).catch(() => {});
  });
  inner.append(example, variable, size, resource, copy);
  outer.append(inner);
  return outer;
}

type TeachingTip = HTMLElement & {
  isOpen: boolean;
  show: (anchor: Element) => Promise<void>;
};

function openTip(tip: TeachingTip, anchor: Element | undefined) {
  if (anchor) void tip.show(anchor);
  else tip.isOpen = true;
}

/** Geometry/Typography buttons toggle their targeted tips; the TeachingTip page's
    buttons open theirs, as the gallery's code-behind does (TeachingTipPage.xaml.cs:16-29
    sets IsOpen = true on click, and no tip is open on load). */
function bindTips(names: Map<string, HTMLElement>) {
  for (const [family, count] of [
    ["Typography", 5],
    ["Geometry", 3],
  ] as const) {
    for (let index = 1; index <= count; index += 1) {
      const button = names.get(`Show${family}Button${index}`);
      const tip = names.get(`Show${family}InfoTooltip${index}`) as TeachingTip | undefined;
      if (!button || !tip) continue;
      button.addEventListener("click", () => {
        if (tip.isOpen) tip.isOpen = false;
        else openTip(tip, button);
      });
    }
  }
  for (let index = 1; index <= 3; index += 1) {
    const tip = names.get(`TestButton${index}TeachingTip`) as TeachingTip | undefined;
    if (!tip) continue;
    // TestButton2 is unnamed in XAML; it is the tip's preceding Button and has no Target.
    const previous = tip.previousElementSibling;
    const button =
      names.get(`TestButton${index}`) ??
      (index === 2 && previous?.tagName === "WINUI-BUTTON" ? (previous as HTMLElement) : undefined);
    const target = index === 2 ? undefined : button;
    button?.addEventListener("click", () => openTip(tip, target));
  }
}

/** Page ThemeDictionaries select the same Design asset for the current light/dark theme. */
function bindDesignImage(names: Map<string, HTMLElement>, family: "Typography" | "Geometry") {
  const marker = names.get(`Show${family}Button1`);
  const sample = marker?.closest(".x-sample");
  const images = [
    ...(sample?.querySelectorAll("img[data-design-header]") ?? []),
  ] as HTMLImageElement[];
  if (!images.length) return;
  const media = matchMedia("(prefers-color-scheme: dark)");
  let mounted = false;
  const update = () => {
    if (sample?.isConnected) mounted = true;
    else if (mounted) {
      observer.disconnect();
      media.removeEventListener("change", update);
      return;
    }
    const chosen = document.documentElement.dataset.theme;
    const theme =
      chosen === "dark" || chosen === "light" ? chosen : media.matches ? "dark" : "light";
    for (const image of images) image.src = assetUrl(`Assets/Design/${family}.${theme}.png`);
  };
  const observer = new MutationObserver(update);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  media.addEventListener("change", update);
  update();
}

/** Named code-behind for GeometryPage and the two design-guidance pages. */
export function bindDesignGuidance(names: Map<string, HTMLElement>) {
  bindTips(names);
  bindDesignImage(names, "Typography");
  bindDesignImage(names, "Geometry");
  for (const [name, resource] of [
    ["CopyControlResourceToClipboardButton", "ControlCornerRadius"],
    ["CopyOverlayResourceToClipboardButton", "OverlayCornerRadius"],
  ] as const) {
    names.get(name)?.addEventListener("click", () => {
      void navigator.clipboard?.writeText(resource).catch(() => {});
    });
  }
}
