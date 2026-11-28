import { css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { popupEnter } from "../motion/motion.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";

/**
 * `winui-auto-suggest-box`: a text field with a list of suggestions under it.
 *
 * AutoSuggestBox_themeresources.xaml keeps the TextBox surface and adds `QueryIcon`; its
 * suggestions container is the acrylic fill with `AutoSuggestBoxSuggestionsListBorderBrush`, a 1px
 * `AutoSuggestListBorderThemeThickness`, `AutoSuggestListMargin` 0,2,0,2 and
 * `AutoSuggestListMaxHeight` 374, with `AutoSuggestListPadding` -1,0,-1,0 so the rows line up with
 * the field. Suggestions come from the `suggestions` attribute, one per line.
 */
@customElement("winui-auto-suggest-box")
export class WinUIAutoSuggestBox extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        position: relative;
        min-width: 64px;
      }
      .field {
        display: flex;
        align-items: center;
        gap: 8px;
        min-height: 32px;
        padding: 3px 6px 6px 10px;
        border: 1px solid var(--winui-control-stroke-default);
        border-bottom-color: var(--winui-control-strong-stroke-default);
        border-radius: 4px;
        background: var(--winui-control-fill-default);
        box-sizing: border-box;
      }
      input {
        flex: 1;
        min-width: 0;
        border: 0;
        padding: 0;
        background: transparent;
        font: inherit;
        color: var(--winui-text-primary);
        outline: none;
      }
      input::placeholder {
        color: var(--winui-text-secondary);
      }
      .query {
        font-size: 14px;
        color: var(--winui-text-secondary);
      }
      .list {
        position: absolute;
        inset-inline-start: 0;
        inset-inline-end: 0;
        top: calc(100% + 2px);
        z-index: 40;
        max-height: 374px;
        overflow: auto;
        margin: 2px 0;
        padding: 0 -1px;
        border: 1px solid var(--winui-surface-stroke-flyout);
        border-radius: 8px;
        background: var(--winui-card-fill);
        box-shadow: 0 8px 16px rgba(0, 0, 0, 0.14);
        box-sizing: border-box;
      }
      .list[hidden] {
        display: none;
      }
      .option {
        display: flex;
        align-items: center;
        width: 100%;
        min-height: 32px;
        padding: 0 12px;
        white-space: nowrap;
        overflow: hidden;
        border: 0;
        background: transparent;
        color: var(--winui-text-primary);
        font: inherit;
        text-align: start;
        width: 100%;
        cursor: default;
      }
      .option:hover {
        background: var(--winui-subtle-fill-secondary);
      }
    `,
  ];

  @property() placeholder = "";
  @property() value = "";
  /** One suggestion per line. */
  @property() suggestions = "";
  @state() private open = false;

  private get options(): string[] {
    const query = this.value.trim().toLowerCase();
    return this.suggestions
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0 && (!query || line.toLowerCase().includes(query)));
  }

  /** The suggestion list is a popup, so it opens with PopupThemeTransition. */
  protected override updated(changed: Map<string, unknown>) {
    if (!changed.has("open") || !this.open) return;
    const list = this.renderRoot.querySelector(".list");
    if (list) popupEnter(list, "popup");
  }

  protected override render() {
    const options = this.options;
    return html`
      <div class="field">
        <input
          .value=${this.value}
          placeholder=${this.placeholder}
          @input=${this.onInput}
          @keydown=${this.onKey}
        />
        <span class="query" aria-hidden="true">${unsafeSVG(iconMarkup("search"))}</span>
      </div>
      <div class="list" role="listbox" ?hidden=${!this.open || options.length === 0}>
        ${options.map(
          (option) =>
            html`<button class="option" @click=${() => this.choose(option)}>${option}</button>`,
        )}
      </div>
    `;
  }

  private onInput(event: Event) {
    this.value = (event.target as HTMLInputElement).value;
    this.open = true;
    this.dispatchEvent(
      new CustomEvent("text-change", { detail: this.value, bubbles: true, composed: true }),
    );
  }

  private onKey(event: KeyboardEvent) {
    if (event.key === "Escape") this.open = false;
    if (event.key === "Enter") {
      this.open = false;
      this.dispatchEvent(
        new CustomEvent("submit", { detail: this.value, bubbles: true, composed: true }),
      );
    }
  }

  private choose(option: string) {
    this.value = option;
    this.open = false;
    this.dispatchEvent(
      new CustomEvent("submit", { detail: option, bubbles: true, composed: true }),
    );
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-auto-suggest-box": WinUIAutoSuggestBox;
  }
}
