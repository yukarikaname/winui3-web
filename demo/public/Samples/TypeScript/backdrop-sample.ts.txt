/** SystemBackdropElementPage.xaml.cs: ComboBox.Tag selects the material and Slider sets radius. */
export function bindSystemBackdrop(names: Map<string, HTMLElement>) {
  const host = names.get("DynamicBackdropHost");
  if (!host) return;
  const combo = names.get("BackdropTypeComboBox");
  combo?.addEventListener("selection-change", (event) => {
    const selected = (event as CustomEvent<string>).detail;
    const kind = selected === "Mica" ? "mica" : selected === "MicaAlt" ? "mica-alt" : "acrylic";
    host.setAttribute("kind", kind);
  });
  const slider = names.get("CornerRadiusSlider") as (HTMLElement & { value: number }) | undefined;
  const update = () => {
    if (slider) host.style.borderRadius = slider.value + "px";
  };
  slider?.addEventListener("input", update);
  slider?.addEventListener("change", update);
  update();
}
