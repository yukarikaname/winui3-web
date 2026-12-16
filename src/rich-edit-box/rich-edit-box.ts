import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { fontSize } from "../internal/text.js";

/**
 * `winui-rich-edit-box`: the formatted text field.
 *
 * RichEditBox keeps the TextControl surface -- `TextControlThemeMinHeight` 32,
 * `TextControlThemePadding` 10,3,6,6 and the gradient edge -- and edits rich text instead of a
 * value. The editing commands belong to the page's toolbar, so this element exposes the field and
 * reports `change` with its HTML.
 */
@customElement("winui-rich-edit-box")
export class WinUIRichEditBox extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
      }
      .root {
        min-height: 32px;
        padding: 3px 6px 6px 10px;
        border: 1px solid var(--winui-control-stroke-default);
        border-bottom-color: var(--winui-control-strong-stroke-default);
        border-radius: 4px;
        background: var(--winui-control-fill-default);
        color: var(--winui-text-primary);
        font: inherit;
        box-sizing: border-box;
        overflow: auto;
      }
      .root:hover {
        background: var(--winui-control-fill-secondary);
      }
      :host(:focus-within) .root {
        border-bottom: 2px solid var(--winui-accent);
      }
      .root:empty::before {
        content: attr(data-placeholder);
        color: var(--winui-text-secondary);
      }
      :host([data-scrollbars="hidden-hidden"]) .root {
        scrollbar-width: none;
      }
    `,
  ];

  @property() placeholder = "";
  @property() value = "";
  @property({ type: Boolean, attribute: "accepts-return" }) acceptsReturn = false;
  @property({ attribute: "font-family" }) fontFamily = "";
  @property({ attribute: "font-size" }) fontSize = "";
  @property({
    type: Boolean,
    attribute: "is-spell-check-enabled",
    converter: { fromAttribute: (value) => value !== null && value !== "false" },
  })
  isSpellCheckEnabled = true;
  @property({ attribute: "horizontal-scroll-bar-visibility", reflect: true })
  horizontalScrollBarVisibility = "auto";
  @property({ attribute: "vertical-scroll-bar-visibility", reflect: true })
  verticalScrollBarVisibility = "auto";

  protected override render() {
    return html`
      <div
        class="root"
        part="root"
        contenteditable="true"
        data-placeholder=${this.placeholder}
        spellcheck=${this.isSpellCheckEnabled}
        @keydown=${this.onKeydown}
        @input=${this.onInput}
      ></div>
    `;
  }

  protected override firstUpdated() {
    const root = this.renderRoot.querySelector<HTMLElement>(".root");
    if (root) root.innerHTML = this.value;
  }

  protected override updated(changed: Map<PropertyKey, unknown>) {
    const root = this.renderRoot.querySelector<HTMLElement>(".root");
    if (!root) return;
    this.style.fontFamily = this.fontFamily;
    this.style.fontSize = this.fontSize ? fontSize(this.fontSize) : "";
    if (changed.has("value") && root.innerHTML !== this.value) root.innerHTML = this.value;
    const overflow = (value: string) =>
      value.toLowerCase() === "disabled"
        ? "hidden"
        : value.toLowerCase() === "visible"
          ? "scroll"
          : "auto";
    root.style.overflowX = overflow(this.horizontalScrollBarVisibility);
    root.style.overflowY = overflow(this.verticalScrollBarVisibility);
    root.style.scrollbarWidth =
      this.horizontalScrollBarVisibility.toLowerCase() === "hidden" &&
      this.verticalScrollBarVisibility.toLowerCase() === "hidden"
        ? "none"
        : "auto";
    this.dataset.scrollbars =
      this.horizontalScrollBarVisibility.toLowerCase() +
      "-" +
      this.verticalScrollBarVisibility.toLowerCase();
  }

  private onKeydown = (event: KeyboardEvent) => {
    // RichEditBox AcceptsReturn=false does not insert a new block for Enter.
    if (event.key === "Enter" && !this.acceptsReturn) event.preventDefault();
  };

  private onInput(event: Event) {
    this.value = (event.target as HTMLElement).innerHTML;
    this.dispatchEvent(
      new CustomEvent("change", { detail: this.value, bubbles: true, composed: true }),
    );
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-rich-edit-box": WinUIRichEditBox;
  }
}
