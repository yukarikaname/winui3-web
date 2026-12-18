import { WinUIAnimatedIcon } from "../src/animated-icon/animated-icon.js";
import type { WinUINavigationItem } from "../src/navigation-view/navigation-item.js";
import {
  animatedVisualSources,
  type AnimatedVisualSourceName,
} from "./animated-visuals.generated.js";
import { assetUrl } from "./base.js";

const FALLBACKS: Record<string, string> = {
  AnimatedBackVisualSource: "Back",
  AnimatedChevronDownSmallVisualSource: "ChevronDown",
  AnimatedChevronRightDownSmallVisualSource: "ChevronRight",
  AnimatedChevronUpDownSmallVisualSource: "ChevronUp",
  AnimatedFindVisualSource: "Find",
  AnimatedGlobalNavigationButtonVisualSource: "GlobalNavigationButton",
  AnimatedSettingsVisualSource: "Setting",
};

function setSource(icon: WinUIAnimatedIcon, name: string) {
  const source = animatedVisualSources[name as AnimatedVisualSourceName];
  icon.fallbackIcon = FALLBACKS[name] ?? "Find";
  if (!source) {
    icon.src = "";
    icon.markers = {};
    icon.dataset.unsupportedSource = name;
    return;
  }
  delete icon.dataset.unsupportedSource;
  const onOff = /^(Normal|PointerOver|Pressed)(On|Off)$/.test(icon.state);
  const usesOnOff = name.includes("UpDownSmall") || name.includes("RightDownSmall");
  if (usesOnOff && !onOff) icon.state = "NormalOn";
  else if (!usesOnOff && onOff) icon.state = "Normal";
  icon.src = assetUrl(source.src);
  icon.markers = { ...source.markers };
}

function stateEvents(host: HTMLElement, icon: WinUIAnimatedIcon) {
  host.addEventListener("pointerenter", () => WinUIAnimatedIcon.setState(icon, "PointerOver"));
  host.addEventListener("pointerleave", () => WinUIAnimatedIcon.setState(icon, "Normal"));
  host.addEventListener("pointerdown", () => WinUIAnimatedIcon.setState(icon, "Pressed"));
  host.addEventListener("pointerup", () => WinUIAnimatedIcon.setState(icon, "PointerOver"));
}

/** AnimatedIconPage.xaml.cs: source selection and the parent controls' state changes. */
export function bindAnimatedIconSample(names: Map<string, HTMLElement>) {
  const search = names.get("SearchAnimatedIcon") as WinUIAnimatedIcon | undefined;
  if (search) {
    setSource(search, "AnimatedFindVisualSource");
    const button = search.closest("winui-button");
    if (button) stateEvents(button, search);
    const selector = names.get("AnimatedVisualSourceSelection");
    selector?.addEventListener("selection-change", (event) => {
      setSource(search, String((event as CustomEvent<string>).detail));
    });
  }
  const game = names.get("GameSettingsIcon") as WinUIAnimatedIcon | undefined;
  if (game) {
    setSource(game, "AnimatedSettingsVisualSource");
    game.style.width = "16px";
    game.style.height = "16px";
    const item = game.closest("winui-navigation-item") as WinUINavigationItem | undefined;
    if (item) {
      item.iconContent = game;
      stateEvents(item, game);
    }
  }
}
