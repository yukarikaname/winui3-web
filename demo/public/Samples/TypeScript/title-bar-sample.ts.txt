type TitleBarHost = HTMLElement & {
  heading: string;
  subtitle: string;
  hasBack: boolean;
  paneToggle: boolean;
};
type TextHost = HTMLElement & { value: string };
type ToggleHost = HTMLElement & { checked: boolean };

/** TitleBarPage.xaml's one-way ElementName bindings, kept live by the source controls. */
export function bindTitleBarSample(names: Map<string, HTMLElement>) {
  const bar = names.get("TitleBarControl") as TitleBarHost | undefined;
  if (bar?.tagName !== "WINUI-TITLE-BAR") return;
  const title = names.get("TitleBox") as TextHost | undefined;
  const subtitle = names.get("SubtitleBox") as TextHost | undefined;
  const back = names.get("BackButtonToggle") as ToggleHost | undefined;
  const pane = names.get("PaneToggle") as ToggleHost | undefined;

  const syncText = () => {
    if (title) bar.heading = title.value;
    if (subtitle) bar.subtitle = subtitle.value;
  };
  const syncButtons = () => {
    if (back) bar.hasBack = back.checked;
    if (pane) bar.paneToggle = pane.checked;
  };
  syncText();
  syncButtons();
  for (const input of [title, subtitle]) {
    input?.addEventListener("input", syncText);
    input?.addEventListener("change", syncText);
  }
  for (const toggle of [back, pane]) toggle?.addEventListener("toggled", syncButtons);
}
