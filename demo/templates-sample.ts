/* TemplatesPage.xaml -- three things the dump renders but cannot finish:

   1. CodeTemplateComboBox builds its ItemTemplate in code (TemplatesPage.xaml.cs:18-29):
      a FontIcon over E734 beside the bound text. The combo's CodeTemplate variant draws
      it; the binder only points the combo at it.
   2. The ItemsPanel example's ListView flows its twenty items in a WrapGrid
      (TemplatesPage.xaml:130-133); the Options radios swap the panel between the wrapping
      WrapGrid and the vertical StackPanel (:32-46).
   3. The same radios swap the example's code panel -- Example3.Xaml =
      ReadSampleCodeFileContent("TemplatesSample3_WrapGrid_xaml" | "_StackPanel_xaml")
      (:40,44) -- so the pre takes the gallery's own snippet files. */
import { assetUrl } from "./base.js";

export function bindTemplatesSample(root: HTMLElement) {
  const codeCombo = root.querySelector<HTMLElement>('[data-x-name="CodeTemplateComboBox"]');
  if (codeCombo) codeCombo.setAttribute("item-template", "CodeTemplate");

  const list = root.querySelector<HTMLElement>('[data-x-name="MyListView"]') as
    (HTMLElement & { itemsPanel: string }) | null;
  const radios = [...root.querySelectorAll<HTMLElement>("winui-radio-button")];
  if (!list || radios.length === 0) return;

  const pre = root.querySelector<HTMLElement>('[data-x-name="Example3"] pre');
  for (const radio of radios) {
    radio.addEventListener("checked", () => {
      const stack = radio.dataset.tag === "StackPanel";
      /* WrapGrid flows and wraps; StackPanel is the list's vertical default. */
      list.itemsPanel = stack ? "vertical" : "wrap";
      const file = stack
        ? "TemplatesSample3_StackPanel_xaml.txt"
        : "TemplatesSample3_WrapGrid_xaml.txt";
      void fetch(assetUrl(`Samples/Templates/${file}`))
        .then((response) => (response.ok ? response.text() : ""))
        .then((text) => {
          if (pre && text) pre.textContent = text;
        });
    });
  }
  /* The dump checks WrapGrid at load, and the gallery's initial code panel stays on the
     static SampleDefinition until a radio actually changes -- so only the panel applies. */
  const checked = radios.find((radio) => radio.hasAttribute("checked"));
  if (checked) list.itemsPanel = checked.dataset.tag === "StackPanel" ? "vertical" : "wrap";
}
