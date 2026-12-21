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
 * `AutoSuggestListBorderThemeThickness`, `AutoSuggestListMargin` 0,2,0,2 as padding and
 * `AutoSuggestListMaxHeight` 374. The rows are default ListViewItems, so they carry
 * `ListViewItemMinHeight` 40 and the 16,0,12,0 ListViewItem padding. `QueryIcon` fills a query
 * button that is collapsed while the icon is unset (AutoSuggestBox_Partial.cpp). Suggestions come
 * from the `suggestions` attribute, one per line; the page filters them, so it can also supply
 * the "No results found" row the Gallery shows.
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
        /* The TextControl border as the text box carries it: AutoSuggestBox's inner text box
           is styled by AutoSuggestBoxTextBoxStyle, which sets TextControlBorderBrush
           (generic.xaml:21677) -- 40% of the theme's base colour, 60% on PointerOver and the
           accent when Focused, on one uniform border with no bottom edge. Inlined because the
           token generator's palette is not in this checkout. */
        --text-control-border: rgba(0, 0, 0, 0.4);
        --text-control-border-hover: rgba(0, 0, 0, 0.6);
        --text-control-bg: rgba(255, 255, 255, 0.4);
        --text-control-bg-hover: rgba(255, 255, 255, 0.6);
      }
      :host([data-theme="dark"]) {
        --text-control-border: rgba(255, 255, 255, 0.4);
        --text-control-border-hover: rgba(255, 255, 255, 0.6);
        --text-control-bg: rgba(0, 0, 0, 0.4);
        --text-control-bg-hover: rgba(0, 0, 0, 0.6);
      }
      .field {
        display: flex;
        align-items: center;
        gap: 8px;
        min-height: 32px;
        padding: 3px 6px 6px 10px;
        border: 1px solid var(--text-control-border);
        border-radius: 4px;
        background: var(--text-control-bg);
        box-sizing: border-box;
      }
      .field:hover {
        background: var(--text-control-bg-hover);
        border-color: var(--text-control-border-hover);
      }
      :host(:focus-within) .field {
        border-color: var(--winui-accent);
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
        /* The popup hangs from the field's bottom edge: the placement offsets it by the text
           box height, and AutoSuggestListMargin becomes the container's 2px padding. */
        top: 100%;
        z-index: 40;
        max-height: 374px;
        overflow: hidden auto;
        margin: 0;
        padding: 2px 0;
        border: 1px solid var(--winui-surface-stroke-flyout);
        border-radius: 8px;
        /* AutoSuggestBoxSuggestionsListBackground is AcrylicBackgroundFillColorDefaultBrush,
           the same acrylic as a flyout. */
        background: color-mix(
          in srgb,
          var(--winui-acrylic-inapp-tint) calc(var(--winui-acrylic-inapp-luminosity) * 100%),
          transparent
        );
        -webkit-backdrop-filter: blur(var(--winui-acrylic-blur)) saturate(1.1);
        backdrop-filter: blur(var(--winui-acrylic-blur)) saturate(1.1);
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
        /* ListViewItem_themeresources.xaml: MinHeight 40, Padding 16,0,12,0, corner radius 4. */
        min-height: 40px;
        padding: 0 12px 0 16px;
        border-radius: 4px;
        white-space: nowrap;
        overflow: hidden;
        border: 0;
        background: transparent;
        color: var(--winui-text-primary);
        font: inherit;
        text-align: start;
        cursor: default;
      }
      .option:hover,
      .option.highlight {
        background: var(--winui-subtle-fill-secondary);
      }
    `,
  ];

  @property() placeholder = "";
  @property() value = "";
  /** One suggestion per line. */
  @property() suggestions = "";
  /** Icon name for the query button; the button is hidden while this is empty. */
  @property({ attribute: "query-icon" }) queryIcon = "";
  @state() private open = false;
  @state() private highlight = -1;
  /** The list animates when it first becomes visible, not when the page sets suggestions. */
  private shown = false;

  private get options(): string[] {
    return this.suggestions
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
  }

  /** The suggestion list is a popup, so it opens with PopupThemeTransition. */
  protected override updated() {
    const list = this.renderRoot.querySelector(".list");
    const visible = this.open && this.options.length > 0;
    if (visible && !this.shown && list) popupEnter(list, "popup");
    this.shown = visible;
  }

  protected override firstUpdated() {
    document.addEventListener("pointerdown", this.onPointerDown);
  }

  override disconnectedCallback() {
    document.removeEventListener("pointerdown", this.onPointerDown);
    super.disconnectedCallback();
  }

  private onPointerDown = (event: PointerEvent) => {
    if (this.open && !event.composedPath().includes(this)) this.open = false;
  };

  protected override render() {
    const options = this.options;
    return html`
      <div class="field">
        <input
          .value=${this.value}
          placeholder=${this.placeholder}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded=${this.open}
          @input=${this.onInput}
          @keydown=${this.onKey}
        />
        ${
          this.queryIcon
            ? html`<span class="query" aria-hidden="true"
                >${unsafeSVG(iconMarkup(this.queryIcon))}</span
              >`
            : null
        }
      </div>
      <div class="list" role="listbox" ?hidden=${!this.open || options.length === 0}>
        ${options.map(
          (option, index) =>
            html`<button
              class="option ${index === this.highlight ? "highlight" : ""}"
              role="option"
              aria-selected=${index === this.highlight}
              @click=${() => this.choose(option)}
            >
              ${option}
            </button>`,
        )}
      </div>
    `;
  }

  private onInput(event: Event) {
    this.value = (event.target as HTMLInputElement).value;
    this.open = true;
    this.highlight = -1;
    this.emit("text-change", this.value);
  }

  private onKey(event: KeyboardEvent) {
    const options = this.options;
    if (event.key === "Escape") {
      this.open = false;
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      if (!options.length) return;
      event.preventDefault();
      if (!this.open) {
        this.open = true;
        this.highlight = 0;
        return;
      }
      const delta = event.key === "ArrowDown" ? 1 : -1;
      this.highlight = (this.highlight + delta + options.length) % options.length;
    } else if (event.key === "Enter") {
      this.open = false;
      if (this.highlight >= 0 && this.highlight < options.length)
        this.choose(options[this.highlight]);
      else this.emit("query-submit", this.value);
    }
  }

  private emit(name: string, detail: string) {
    this.dispatchEvent(new CustomEvent(name, { detail, bubbles: true, composed: true }));
  }

  /** A chosen suggestion is not a query: the page opens the sample instead of searching again. */
  private choose(option: string) {
    this.value = option;
    this.open = false;
    this.highlight = -1;
    this.emit("suggestion-select", option);
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-auto-suggest-box": WinUIAutoSuggestBox;
  }
}
