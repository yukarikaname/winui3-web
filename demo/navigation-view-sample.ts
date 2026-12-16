type NavigationHost = HTMLElement & { paneTitle: string };
type TextHost = HTMLElement & { value: string };

/** NavigationViewPage.xaml's PaneTitle ElementName binding. */
export function bindNavigationViewSample(names: Map<string, HTMLElement>) {
  const view = names.get("nvSample") as NavigationHost | undefined;
  const text = names.get("paneText") as TextHost | undefined;
  if (view?.tagName !== "WINUI-NAVIGATION-VIEW" || !text) return;
  const sync = () => {
    view.paneTitle = text.value;
  };
  sync();
  text.addEventListener("input", sync);
  text.addEventListener("change", sync);
}
