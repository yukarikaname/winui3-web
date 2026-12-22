import type { WinUINavigationItem } from "./navigation-item.js";
import type { WinUINavigationView } from "./navigation-view.js";

/** NavigationView.cpp FindLowestLevelContainerToDisplaySelectionIndicator. The framework
 * descends while the children's repeater is visible; the repeater shows under
 * [expanded][pane-open], so a group left expanded by an earlier pane session still hosts the
 * bar once the pane closes. */
function indicatorHost(item: WinUINavigationItem): WinUINavigationItem {
  let current = item;
  let parent = current.parentElement?.closest<WinUINavigationItem>("winui-navigation-item");
  while (parent && !(parent.expanded && parent.hasAttribute("pane-open"))) {
    current = parent;
    parent = current.parentElement?.closest<WinUINavigationItem>("winui-navigation-item");
  }
  return current;
}

/** NavigationView.cpp: move the old and new selection indicators over the shared 600ms batch. */
export function animateNavigationIndicator(view: WinUINavigationView, previous: string) {
  const items = [...view.querySelectorAll<WinUINavigationItem>("winui-navigation-item")];
  const previousItem = items.find((item) => item.value === previous);
  const selectedItem = items.find((item) => item.selected);
  if (!previousItem || !selectedItem) return;
  const from = indicatorHost(previousItem);
  const to = indicatorHost(selectedItem);
  if (from === to) return;
  // NavigationView::AnimateSelectionChanged aborts the old batch before measuring a new one.
  for (const item of items) {
    const indicator = item.renderRoot.querySelector<HTMLElement>(".indicator");
    for (const animation of indicator?.getAnimations() ?? []) animation.cancel();
  }
  const fromIndicator = from.renderRoot.querySelector<HTMLElement>(".indicator");
  const toIndicator = to.renderRoot.querySelector<HTMLElement>(".indicator");
  if (!fromIndicator || !toIndicator) return;
  // TransformToVisual(paneContentGrid) measures indicators, not item hosts.
  const offset =
    toIndicator.getBoundingClientRect().top - fromIndicator.getBoundingClientRect().top;
  from.slideIndicator(0, offset, true);
  to.slideIndicator(-offset, 0, false);
}
