// SplitViewPage.xaml binds IsPaneOpen to togglePaneButton.IsChecked TwoWay through
// nullableBooleanToBooleanConverter, and the binder does not port converters, so the link is
// made here instead: the button's toggled event drives the pane, starting from the button's
// initial IsChecked="True". The sample closes the pane only through the button, so the TwoWay
// hop back to the button is not needed.
export function bindSplitViewSample(names: Map<string, HTMLElement>) {
  const button = names.get("togglePaneButton") as (HTMLElement & { checked?: boolean }) | undefined;
  const split = names.get("splitView");
  if (!button || !split) return;
  const apply = () => split.toggleAttribute("pane-open", Boolean(button.checked));
  button.addEventListener("toggled", apply);
  button.addEventListener("change", apply);
  apply();
}
