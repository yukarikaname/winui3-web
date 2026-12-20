// PopupPage.xaml.cs: the button opens the popup, the popup's Close button closes it, and the
// Closed handler re-enables the light-dismiss toggle. The dump loses the handlers, so the
// binder links the buttons; the toggle's disabled dance stays with the code-behind.
export function bindPopupSample(names: Map<string, HTMLElement>) {
  const popup = names.get("StandardPopup") as
    (HTMLElement & { hidden: boolean; close: () => void }) | undefined;
  if (!popup) return;
  const example = popup.closest<HTMLElement>(".x-example");
  const show = [...(example?.querySelectorAll("winui-button") ?? [])].find((button) =>
    (button.textContent ?? "").includes("Show Popup"),
  );
  show?.addEventListener("click", () => {
    popup.hidden = false;
  });
  for (const button of popup.querySelectorAll("winui-button")) {
    button.addEventListener("click", () => popup.close());
  }
}
