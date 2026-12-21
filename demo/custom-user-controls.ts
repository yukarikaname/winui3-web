import { div, frame, num, str, type XbfNode } from "./xaml/node.js";
import { iconMarkup, iconNameForGlyph } from "../src/internal/icons.js";

function text(value: string, className = ""): HTMLElement {
  const el = document.createElement("winui-text-block");
  el.setAttribute("size", "body");
  el.setAttribute("font-weight", "Normal");
  el.textContent = value;
  if (className) el.className = className;
  return el;
}

function button(label: string): HTMLElement {
  const el = document.createElement("winui-button");
  const content = document.createElement("span");
  content.textContent = label;
  el.append(content);
  return el;
}

/** CounterControl.xaml: 8px vertical stack, 20px live count and a 100px action button. */
export function renderCounterControl(node: XbfNode): HTMLElement {
  const root = div("x-stack x-counter-control");
  root.style.gap = "8px";
  root.style.alignSelf = "flex-start";
  root.dataset.count = "0";
  const increment = str(node, "Mode") !== "Decrement";
  root.dataset.mode = increment ? "Increment" : "Decrement";

  const count = text("0", "x-counter-value");
  count.setAttribute("font-size", "20");
  count.style.textAlign = "center";
  count.setAttribute("aria-live", "polite");
  count.setAttribute("aria-label", "Counter value");
  const action = button(increment ? "Increase" : "Decrease");
  action.style.minWidth = "100px";
  action.style.alignSelf = "center";
  action.setAttribute("aria-label", (increment ? "Increase" : "Decrease") + " counter");
  action.addEventListener("click", () => {
    const next = Number(root.dataset.count) + (increment ? 1 : -1);
    root.dataset.count = String(next);
    count.textContent = String(next);
  });
  root.append(count, action);
  frame(node, root);
  return root;
}

/** TemperatureConverterControl.xaml.cs: HasText gates conversion; valid numbers use F2. */
export function renderTemperatureConverter(node: XbfNode): HTMLElement {
  const root = div("x-stack x-temperature-converter");
  root.style.gap = "8px";
  const input = document.createElement("winui-text-box");
  input.setAttribute("header", "Enter Temperature in Celsius");
  input.setAttribute("placeholder", "Celsius");
  input.style.width = "200px";
  const convert = button("Convert to Fahrenheit");
  convert.style.width = "200px";
  const result = text("", "x-temperature-result");
  result.setAttribute("font-weight", "SemiBold");

  const updateEnabled = () => {
    const enabled = Boolean(((input as HTMLElement & { value: string }).value ?? "").trim());
    (convert as HTMLElement & { disabled: boolean }).disabled = !enabled;
    convert.toggleAttribute("disabled", !enabled);
  };
  input.addEventListener("input", updateEnabled);
  convert.addEventListener("click", () => {
    const raw = (input as HTMLElement & { value: string }).value;
    const celsius = Number(raw.trim());
    result.textContent =
      raw.trim() && Number.isFinite(celsius)
        ? "Fahrenheit: " + ((celsius * 9) / 5 + 32).toFixed(2) + "°F"
        : "Invalid input!";
  });
  updateEnabled();
  root.append(input, convert, result);
  frame(node, root);
  return root;
}

function validationLine(glyph: string, message: string, critical: boolean): HTMLElement {
  const line = div("x-password-validation-line");
  /* ValidatedPasswordBox.cs uses the same RGB values as SystemFillColorCritical/Success. */
  line.style.color = critical ? "var(--winui-critical)" : "var(--winui-success)";
  const icon = document.createElement("span");
  icon.className = "x-glyph";
  icon.setAttribute("aria-hidden", "true");
  icon.style.fontSize = "14px";
  /* The validation glyphs (ValidatedPasswordBox.cs:92,96 -- E930 completed, EA39 error)
     draw from the committed icon set's outlines; the Segoe font the gallery paints them
     with exists only on Windows. */
  icon.innerHTML = iconMarkup(iconNameForGlyph(glyph));
  line.append(icon, document.createTextNode(" " + message));
  return line;
}

/** ValidatedPasswordBox.cs: update all rules and IsValid on every PasswordChanged. */
export function renderValidatedPasswordBox(node: XbfNode): HTMLElement {
  const root = div("x-stack x-validated-password") as HTMLElement & {
    IsValid: boolean;
    Password: string;
  };
  root.IsValid = false;
  root.Password = "";
  root.style.gap = "4px";
  const password = document.createElement("winui-password-box");
  password.setAttribute("header", str(node, "Header"));
  password.setAttribute("placeholder", str(node, "PlaceholderText"));
  const validation = div("x-password-validation");
  validation.setAttribute("aria-live", "polite");
  validation.hidden = true;
  const minimum = num(node, "MinLength") ?? 8;

  password.addEventListener("input", () => {
    const value = (password as HTMLElement & { value: string }).value;
    const hasMinLength = value.length >= minimum;
    const hasUppercase = Array.from(value).some((char) => /\p{Lu}/u.test(char));
    const hasNumber = Array.from(value).some((char) => /\p{Nd}/u.test(char));
    root.Password = value;
    root.IsValid = hasMinLength && hasUppercase && hasNumber;
    root.toggleAttribute("data-valid", root.IsValid);
    validation.replaceChildren();
    validation.hidden = value.length === 0;
    if (!value) return;
    if (root.IsValid) {
      validation.append(validationLine("\uE930", "Password is valid", false));
    } else {
      if (!hasUppercase) validation.append(validationLine("\uEA39", "Missing uppercase", true));
      if (!hasNumber) validation.append(validationLine("\uEA39", "Missing number", true));
      if (!hasMinLength) validation.append(validationLine("\uEA39", "Too short!", true));
    }
  });
  root.append(password, validation);
  frame(node, root);
  return root;
}

/** CustomUserControlsPage.xaml: the unnamed Submit button follows PasswordInput.IsValid. */
export function bindCustomUserControls(names: Map<string, HTMLElement>) {
  const password = names.get("PasswordInput") as (HTMLElement & { IsValid?: boolean }) | undefined;
  if (!password) return;
  const submit = [...(password.parentElement?.children ?? [])].find(
    (child) => child.tagName === "WINUI-BUTTON" && child.textContent === "Submit",
  ) as (HTMLElement & { disabled: boolean }) | undefined;
  if (!submit) return;
  const update = () => {
    submit.disabled = !password.IsValid;
    submit.toggleAttribute("disabled", !password.IsValid);
  };
  password.addEventListener("input", update);
  update();
}
