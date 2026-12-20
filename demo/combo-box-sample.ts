// ComboBoxPage.xaml.cs: Combo3 carries its FontSizes list from code-behind and
// Combo3_Loaded selects index 2 (10); the dump keeps neither, so the page's
// "(x:Double)Combo3.SelectedValue" binding would read an empty combo. Fill the options,
// seed the selection, and nudge the binding refresh -- it ran before these options existed.
const FONT_SIZES = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 36, 48, 72];

export function bindComboBoxSample(names: Map<string, HTMLElement>) {
  const combo = names.get("Combo3");
  if (!combo) return;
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
