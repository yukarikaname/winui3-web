import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { iconMarkup } from "../internal/icons.js";
import { WinUIMenuFlyoutItem } from "./menu-flyout.js";

/** RadioMenuFlyoutItem.cpp keeps one checked item per GroupName across the process. */
const selection = new Map<string, WinUIRadioMenuFlyoutItem>();

/** A MenuFlyoutItem with radio semantics and a CheckMark instead of a toggle on each click. */
@customElement("winui-radio-menu-flyout-item")
export class WinUIRadioMenuFlyoutItem extends WinUIMenuFlyoutItem {
  static override styles = [
    ...WinUIMenuFlyoutItem.styles,
    css`
      .check {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        width: 16px;
        height: 16px;
        margin-inline-end: 12px;
        font-size: 16px;
      }
    `,
  ];

  private _checked = false;
  @property({ attribute: "group-name" }) groupName = "";

  @property({ type: Boolean, reflect: true })
  get checked() {
    return this._checked;
  }
  set checked(value: boolean) {
    const previous = this._checked;
    this._checked = value;
    this.requestUpdate("checked", previous);
    this.updateGroup();
  }

  override connectedCallback() {
    super.connectedCallback();
    this.updateGroup();
  }

  override disconnectedCallback() {
    if (selection.get(this.groupName) === this) selection.delete(this.groupName);
    super.disconnectedCallback();
  }

  protected override updated(changed: Map<PropertyKey, unknown>) {
    super.updated(changed);
    if (changed.has("groupName")) {
      const previous = changed.get("groupName") as string;
      if (selection.get(previous) === this) selection.delete(previous);
      this.updateGroup();
    }
  }

  private updateGroup() {
    if (!this.checked) return;
    const previous = selection.get(this.groupName);
    if (previous && previous !== this) previous.checked = false;
    selection.set(this.groupName, this);
  }

  protected override render() {
    return html`
      <button
        type="button"
        part="item"
        role="menuitemradio"
        aria-checked=${String(this.checked)}
        ?disabled=${this.disabled}
        @click=${this.invoke}
      >
        <span class="check" aria-hidden="true"
          >${this.checked ? unsafeSVG(iconMarkup("CheckMark")) : null}</span
        >
        ${
          this.icon
            ? html`<span class="icon" aria-hidden="true">${unsafeSVG(iconMarkup(this.icon))}</span>`
            : null
        }
        <span class="label"><slot></slot></span>
        ${this.accelerator ? html`<span class="accelerator">${this.accelerator}</span>` : null}
      </button>
    `;
  }

  protected override invoke() {
    if (this.disabled) return;
    // OnInternalIsCheckedChanged rejects only a user-driven uncheck; every invocation still clicks.
    if (!this.checked) this.checked = true;
    super.invoke();
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-radio-menu-flyout-item": WinUIRadioMenuFlyoutItem;
  }
}
