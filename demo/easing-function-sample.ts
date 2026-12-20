import { ease, type EasingMode } from "./easing.js";

/* EasingFunctionPage.xaml.cs:24-36 -- the combo lists the eleven easing types the page
   constructs, SelectedIndex 0 being BackEase. Button4_Click animates the rectangle's
   translateX between 0 and 200 over 500ms with the selected type and the checked
   EasingMode radio (EasingFunctionPage.xaml:147-205, EasingFunctionPage.xaml.cs:78-104).
   The dump keeps neither the list nor the storyboard. */
const EASINGS = [
  "BackEase",
  "BounceEase",
  "CircleEase",
  "CubicEase",
  "ElasticEase",
  "ExponentialEase",
  "PowerEase",
  "QuadraticEase",
  "QuarticEase",
  "QuinticEase",
  "SineEase",
];

export function bindEasingFunctionSample(names: Map<string, HTMLElement>) {
  const combo = names.get("EasingComboBox") as
    (HTMLElement & { selectedValue?: unknown }) | undefined;
  if (combo) {
    combo.replaceChildren(
      ...EASINGS.map((name) => {
        const item = document.createElement("winui-combo-box-item");
        item.setAttribute("value", name);
        item.textContent = name;
        return item;
      }),
    );
  }
  const example = names.get("Example4");
  const button = example?.querySelector<HTMLElement>("winui-button");
  const shape = example?.querySelector<HTMLElement>(".x-shape");
  if (!button || !shape) return;

  let position = 0;
  button.addEventListener("click", () => {
    const selected = combo?.selectedValue;
    const name = typeof selected === "string" && EASINGS.includes(selected) ? selected : EASINGS[0];
    const mode: EasingMode = names.get("easeInRB")?.hasAttribute("checked")
      ? "easeIn"
      : names.get("easeInOutRB")?.hasAttribute("checked")
        ? "easeInOut"
        : "easeOut";
    const from = position;
    const to = position > 0 ? 0 : 200;
    const start = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, (now - start) / 500);
      position = from + (to - from) * ease(name, mode, progress);
      shape.style.transform = `translateX(${position}px)`;
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
}
