import {
  brushDuration,
  brushEasing,
  scalarDuration,
  scalarEasing,
  vectorDuration,
} from "./implicit-transition.generated.js";

type Names = Map<string, HTMLElement>;
type NumberHost = HTMLElement & { value: number };
type ScalarProperty = "opacity" | "rotate" | "scale" | "translate" | "backgroundColor";

/* SharedTransitionAnimations uses this.StartingValue. Read it before cancelling the old
   animation, then leave the new value inline when the replacement finishes. */
function play(
  el: HTMLElement,
  property: ScalarProperty,
  from: string,
  to: string,
  duration: number,
  easing: string,
) {
  el.getAnimations().forEach((animation) => animation.cancel());
  const cssProperty = property === "backgroundColor" ? "background-color" : property;
  el.style.setProperty(cssProperty, to);
  if (from === to) return;
  el.animate([{ [property]: from }, { [property]: to }], { duration, easing });
}

function playCurrent(
  el: HTMLElement,
  property: Exclude<ScalarProperty, "scale" | "translate" | "backgroundColor">,
  to: string,
) {
  const computed = getComputedStyle(el);
  const from = (property === "opacity" ? computed.opacity : computed.rotate) || "0deg";
  play(el, property, from === "none" ? "0deg" : from, to, scalarDuration, scalarEasing);
}

function playBrush(el: HTMLElement, to: string) {
  play(el, "backgroundColor", getComputedStyle(el).backgroundColor, to, brushDuration, brushEasing);
}

function numberValue(el: NumberHost | undefined) {
  if (!el) return 0;
  // ImplicitTransitionPage.xaml.cs EnsureValueIsNumber writes zero back for NaN.
  if (Number.isNaN(el.value)) el.value = 0;
  return el.value;
}

function onApply(
  button: HTMLElement | undefined,
  input: NumberHost | undefined,
  apply: (value: number) => void,
) {
  button?.addEventListener("click", () => apply(numberValue(input)));
  // NumberBox commits Enter on keyup; applying after that reads the same value as the C# handler.
  input?.addEventListener("keyup", (event) => {
    if ((event as KeyboardEvent).key === "Enter") apply(numberValue(input));
  });
}

function vector(value: string, kind: "scale" | "translate"): [number, number, number] {
  const values = (value.match(/-?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi) ?? []).map(Number);
  if (kind === "scale") {
    if (!values.length) return [1, 1, 1];
    if (values.length === 1) return [values[0], values[0], 1];
    if (values.length === 2) return [values[0], values[1], 1];
    return [values[0], values[1], values[2]];
  }
  return [values[0] ?? 0, values[1] ?? 0, values[2] ?? 0];
}

function applyVector(
  el: HTMLElement,
  kind: "scale" | "translate",
  target: number,
  components: [boolean, boolean, boolean],
) {
  const computed = getComputedStyle(el);
  const from = vector(kind === "scale" ? computed.scale : computed.translate, kind);
  const to: [number, number, number] = [target, target, target];
  // Vector3Transition snaps disabled components at the beginning and returns no animation when
  // every component is disabled. CSS scale/translate expose the same three channels.
  const start = from.map((value, index) => (components[index] ? value : to[index])) as typeof to;
  const format = (values: typeof to) =>
    values.map((value) => String(value) + (kind === "translate" ? "px" : "")).join(" ");
  play(el, kind, format(start), format(to), vectorDuration, scalarEasing);
}

function checked(names: Names, name: string) {
  return (names.get(name) as (HTMLElement & { checked?: boolean }) | undefined)?.checked === true;
}

/** Explicit code-behind mapping for ImplicitTransitionPage.xaml.cs. */
export function bindImplicitTransition(names: Names) {
  const opacity = names.get("OpacityRectangle");
  if (opacity) {
    onApply(names.get("OpacityBtn"), names.get("OpacityNumberBox") as NumberHost, (value) => {
      playCurrent(opacity, "opacity", String(value));
    });
  }

  const rotation = names.get("RotationRectangle");
  if (rotation) {
    // RotationButton_Click sets CenterPoint to ActualWidth/2, ActualHeight/2.
    rotation.style.transformOrigin = "center";
    onApply(names.get("RotateBtn"), names.get("RotationNumberBox") as NumberHost, (value) => {
      playCurrent(rotation, "rotate", value + "deg");
    });
  }

  const scale = names.get("ScaleRectangle");
  const scaleInput = names.get("ScaleNumberBox") as NumberHost | undefined;
  if (scale && scaleInput) {
    // UIElement.CenterPoint defaults to zero; unlike RotationButton_Click, Scale does not set it.
    scale.style.transformOrigin = "0 0";
    const apply = (value: number) =>
      applyVector(scale, "scale", value, [
        checked(names, "ScaleX"),
        checked(names, "ScaleY"),
        checked(names, "ScaleZ"),
      ]);
    onApply(names.get("ScaleBtn"), scaleInput, apply);
    for (const button of scaleInput.parentElement?.querySelectorAll("winui-button[tag]") ?? []) {
      button.addEventListener("click", () => apply(Number(button.getAttribute("tag"))));
    }
  }

  const translation = names.get("TranslateRectangle");
  const translationInput = names.get("TranslationNumberBox") as NumberHost | undefined;
  if (translation && translationInput) {
    const apply = (value: number) =>
      applyVector(translation, "translate", value, [
        checked(names, "TranslateX"),
        checked(names, "TranslateY"),
        checked(names, "TranslateZ"),
      ]);
    onApply(names.get("TranslateBtn"), translationInput, apply);
    for (const button of translationInput.parentElement?.querySelectorAll("winui-button[tag]") ??
      []) {
      button.addEventListener("click", () => apply(Number(button.getAttribute("tag"))));
    }
  }

  const presenter = names.get("BrushPresenter");
  if (presenter) {
    presenter.dataset.brush = "blue";
    names.get("BgColorBtn")?.addEventListener("click", () => {
      const yellow = presenter.dataset.brush === "blue";
      presenter.dataset.brush = yellow ? "yellow" : "blue";
      // BackgroundButton_Click toggles Microsoft.UI.Colors.Blue and Yellow.
      playBrush(presenter, yellow ? "rgb(255, 255, 0)" : "rgb(0, 0, 255)");
    });
  }
}
