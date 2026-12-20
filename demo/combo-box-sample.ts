// ComboBoxPage.xaml.cs: Combo3 carries its FontSizes list from code-behind and
// Combo3_Loaded selects index 2 (10); the dump keeps neither, so the page's
// "(x:Double)Combo3.SelectedValue" binding would read an empty combo. Fill the options,
// seed the selection, and nudge the binding refresh -- it ran before these options existed.
const FONT_SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 36, 48, 72];

/* ComboBoxPage.xaml:45-67 -- Combo2 lists FontHelper.Fonts (FontHelper.cs:11-17), five
   FontItem(name, FontFamily(name)) pairs, and Control2Output's FontFamily binds to
   ((helper:FontItem)Combo2.SelectedItem).Font. The dump keeps the cast expression but not
   the list, so the binder fills the options and mirrors the selection onto the output. */
const FONTS = ["Arial", "Comic Sans MS", "Courier New", "Segoe UI", "Times New Roman"];

export function bindComboBoxSample(names: Map<string, HTMLElement>) {
  const combo = names.get("Combo3");
  if (combo) {
    combo.replaceChildren(
      ...FONT_SIZES.map((size) => {
        const item = document.createElement("winui-combo-box-item");
        item.setAttribute("value", String(size));
        item.textContent = String(size);
        return item;
      }),
    );
    (combo as HTMLElement & { selectedIndex: number }).selectedIndex = 2;
    /* The binding ran before these options existed and read an empty selection; nudge the
       refresh once the combo has synced them -- the way a selection would. */
    const nudge = (tries: number) => {
      const value = (combo as HTMLElement & { selectedValue?: unknown }).selectedValue;
      if ((value === "" || value == null) && tries > 0) {
        setTimeout(() => nudge(tries - 1), 30);
        return;
      }
      combo.dispatchEvent(new Event("change", { bubbles: true }));
    };
    nudge(10);
  }

  const fontCombo = names.get("Combo2");
  const output = names.get("Control2Output");
  if (fontCombo) {
    fontCombo.replaceChildren(
      ...FONTS.map((font) => {
        const item = document.createElement("winui-combo-box-item");
        item.setAttribute("value", font);
        item.textContent = font;
        return item;
      }),
    );
    // The dump's SelectedIndex 2 is Courier New.
    (fontCombo as HTMLElement & { selectedIndex: number }).selectedIndex = 2;
    /* The options sync asynchronously, so the mirror retries until the combo reports a
       selection -- the way the refresh above does. */
    const mirror = (tries: number) => {
      const selected = (fontCombo as HTMLElement & { selectedValue?: unknown }).selectedValue;
      if ((selected === "" || selected == null) && tries > 0) {
        setTimeout(() => mirror(tries - 1), 30);
        return;
      }
      if (output && typeof selected === "string") {
        output.setAttribute("font-family", selected);
      }
    };
    fontCombo.addEventListener("selection-change", () => mirror(0));
    mirror(10);
  }
}
