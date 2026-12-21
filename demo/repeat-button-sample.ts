/* RepeatButtonPage.xaml.cs:18-25 counts every Click into the output TextBlock and
   announces it. The component's invoke event is the repeat button's Click -- it fires
   once per repetition while the pointer or Space stays pressed, the way
   RepeatButton_Partial.cpp's UpdateRepeatState drives it. */
export function bindRepeatButtonSample(names: Map<string, HTMLElement>) {
  const button = names.get("Control1");
  const output = names.get("Control1Output");
  /* Control1/Control1Output are the gallery's generic names -- other pages name their
     own controls that way, and seven components raise invoke. Only the repeat button
     on this page gets the counter. */
  if (!button || !output || button.tagName !== "WINUI-REPEAT-BUTTON") return;
  let clicks = 0;
  /* SetDialogResultText-style announcement: the LiveRegionChanged event the
     code-behind raises maps to a polite live region. */
  output.setAttribute("aria-live", "polite");
  button.addEventListener("invoke", () => {
    clicks += 1;
    output.textContent = "Number of clicks: " + clicks;
  });
}
