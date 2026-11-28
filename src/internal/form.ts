import { property } from "lit/decorators.js";
import { WinUIElement } from "./base.js";

/**
 * The baseline for controls that take part in a form.
 *
 * WinUI has no HTML form model, so the mapping is the one the platform would pick for a
 * like-named input: a text box submits its text, a checkbox submits "on" while checked and
 * nothing while unchecked, and a disabled control submits nothing. Validity is limited to
 * what the controls can know without a model: `required` and empty.
 */
export class WinUIFormElement extends WinUIElement {
  static formAssociated = true;

  @property({ reflect: true }) name = "";
  @property({ type: Boolean, reflect: true }) required = false;

  protected internals: ElementInternals;
  private initialValue: string | null = null;

  constructor() {
    super();
    this.internals = this.attachInternals();
  }

  get form(): HTMLFormElement | null {
    return this.internals.form;
  }

  get labels(): NodeList | null {
    return this.internals.labels;
  }

  get validity(): ValidityState {
    return this.internals.validity;
  }

  get validationMessage(): string {
    return this.internals.validationMessage;
  }

  get willValidate(): boolean {
    return this.internals.willValidate;
  }

  checkValidity(): boolean {
    return this.internals.checkValidity();
  }

  reportValidity(): boolean {
    return this.internals.reportValidity();
  }

  /** The value this control submits; null means it is not part of the form data. */
  protected formValue(): string | null {
    const self = this as unknown as { checked?: boolean; value?: unknown };
    if (self.checked === undefined) return null;
    if (!self.checked) return null;
    // A checkbox may carry its own value; without one the platform's "on" stands in.
    return typeof self.value === "string" && self.value ? self.value : "on";
  }

  /** Rewrites the control from a submitted value, used by reset and state restore. */
  protected applyFormValue(value: string | null) {
    const self = this as unknown as {
      value?: string | number;
      selected?: string;
      checked?: boolean;
    };
    if (typeof self.selected === "string") self.selected = value ?? "";
    else if (typeof self.value === "number") self.value = Number(value ?? 0);
    else if (typeof self.value === "string") self.value = value ?? "";
    else self.checked = value !== null && value !== "";
  }

  protected syncFormValue() {
    const disabled = (this as unknown as { disabled?: boolean }).disabled === true;
    const value = disabled ? null : this.formValue();
    this.internals.setFormValue(value);

    if (!disabled && this.required && (value === null || value === "")) {
      this.internals.setValidity({ valueMissing: true }, "Please fill out this field.");
    } else {
      this.internals.setValidity({});
    }
  }

  override connectedCallback() {
    super.connectedCallback();
    if (this.initialValue === null) this.initialValue = this.formValue();
    this.syncFormValue();
  }

  protected override updated(changed: Map<PropertyKey, unknown>) {
    super.updated(changed);
    for (const key of ["value", "checked", "selected", "disabled", "required", "name"]) {
      if (changed.has(key)) {
        this.syncFormValue();
        return;
      }
    }
  }

  formResetCallback() {
    this.applyFormValue(this.initialValue);
    this.syncFormValue();
  }

  formStateRestoreCallback(state: string | File | FormData | null) {
    this.applyFormValue(typeof state === "string" ? state : null);
    this.syncFormValue();
  }

  formDisabledCallback(disabled: boolean) {
    (this as unknown as { disabled: boolean }).disabled = disabled;
    this.syncFormValue();
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-form-element": WinUIFormElement;
  }
}
