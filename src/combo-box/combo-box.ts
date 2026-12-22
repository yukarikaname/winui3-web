import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property, state } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { WinUIFormElement } from "../internal/form.js";
import { onChildrenChange } from "../internal/children.js";
import { popupEnter } from "../motion/motion.js";
import { iconMarkup } from "../internal/icons.js";

interface Option {
  value: string;
  label: string;
  disabled: boolean;
  data: unknown;
}

function member(data: unknown, path: string): unknown {
  if (!path) return data;
  return path.split(".").reduce<unknown>((value, key) => {
    if (value && typeof value === "object") return (value as Record<string, unknown>)[key];
    return undefined;
  }, data);
}

/**
 * `winui-combo-box`: a WinUI 3 drop-down.
 *
 * The metrics are the control's: `ComboBoxMinHeight` 32, `ComboBoxPadding` 12,5,0,7, a 12px
 * chevron held 14px from the right, and a flyout that repeats the pill of the closed state.
 * Options are light-DOM `winui-combo-box-item` elements so the text stays selectable by the
 * page and the control only reads their values.
 */
@customElement("winui-combo-box")
export class WinUIComboBox extends WinUIFormElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        position: relative;
        display: inline-flex;
        min-width: 64px;
        /* ComboBoxBorderBrush is SystemControlForegroundBaseMediumLow
           (generic.xaml:676) -- the same 40%-of-the-base-colour the text box carries, with
           ComboBoxBorderBrushPointerOver (:677) at 60%. Inlined because the token generator's
           palette is not in this checkout. */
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
      .root {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        box-sizing: border-box;
        width: 100%;
        min-height: 32px;
        /* ComboBoxPadding is 12,5,0,7 on the content presenter; the 1px border is painted by
           the background behind it, so the border box is 32 tall and the text starts at 5. */
        padding: 4px 0 6px 11px;
        line-height: 20px;
        /* The dark bottom edge had no source in the template. */
        border: 1px solid var(--text-control-border);
        border-radius: 4px;
        background: var(--text-control-bg);
        color: var(--winui-text-primary);
        font: inherit;
        text-align: start;
        cursor: default;
      }
      .root:hover {
        background: var(--text-control-bg-hover);
        border-color: var(--text-control-border-hover);
      }
      /* The gallery's focused combo does not ring: its Focused state raises a
         HighlightBackground layer painted with HighlightListAccentLow -- the accent at 0.6
         opacity (generic.xaml:301,667) -- over the field. The wash layers over a background
         chain still being traced, so the keyboard ring stands until that lands. */
      .root:focus-visible {
        outline: 2px solid var(--winui-text-primary);
        outline-offset: 1px;
      }
      /*
       * DropDownGlyph is an AnimatedIcon whose visual flips when the list opens; that timing
       * lives in the Lottie, so the flip uses the framework's fast control duration.
       */
      .chevron {
        width: 12px;
        height: 12px;
        margin-inline-end: 13px;
        flex: none;
        transition: transform var(--winui-duration-fast) var(--winui-ease-standard);
      }
      .chevron.open {
        transform: rotate(180deg);
      }
      button.chevron {
        padding: 0;
        border: 0;
        background: transparent;
        color: inherit;
      }
      input.value {
        flex: 1;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        outline: none;
      }
      .template-dot,
      .swatch {
        display: inline-block;
        flex: none;
        width: 8px;
        height: 8px;
        margin-inline-end: 8px;
        border-radius: 50%;
        background: var(--winui-accent);
      }
      .template-star {
        display: inline-block;
        margin-inline-end: 8px;
      }
      .template-star svg {
        width: 1em;
        height: 1em;
      }
      .swatch {
        border-radius: 2px;
        background: var(--swatch-color, transparent);
      }
      .placeholder {
        color: var(--winui-text-secondary);
      }
      .value {
        min-width: 0;
        overflow: hidden;
        white-space: nowrap;
        text-overflow: clip;
      }
      .list {
        position: absolute;
        top: calc(100% + 4px);
        inset-inline-start: 0;
        z-index: 20;
        min-width: 100%;
        padding: 4px;
        border: 1px solid var(--winui-surface-stroke-flyout);
        border-radius: 8px;
        /* ComboBoxDropDownBackground is AcrylicInAppFillColorDefaultBrush. */
        background: color-mix(
          in srgb,
          var(--winui-acrylic-inapp-tint) calc(var(--winui-acrylic-inapp-luminosity) * 100%),
          transparent
        );
        -webkit-backdrop-filter: blur(var(--winui-acrylic-blur)) saturate(1.1);
        backdrop-filter: blur(var(--winui-acrylic-blur)) saturate(1.1);
        box-shadow: 0 8px 16px rgba(0, 0, 0, 0.14);
      }
      /*
       * A ComboBoxItem is a 5,2 margin around 11,5,11,7 of padding (ComboBoxItemThemePadding),
       * and its text does not wrap: TextBlock's default TextWrapping is NoWrap, so a long label is
       * clipped rather than grown into a second line.
       */
      .option {
        position: relative;
        display: flex;
        align-items: center;
        width: calc(100% - 10px);
        margin: 2px 5px;
        min-height: 32px;
        padding: 5px 11px 7px;
        white-space: nowrap;
        overflow: hidden;
        border: 0;
        border-radius: 3px;
        background: transparent;
        color: inherit;
        font: inherit;
        text-align: start;
        cursor: default;
      }
      /* ComboBoxItemPill: 3x16 accent bar, 1px in from the item's edge, radius 1.5. */
      .option::before {
        content: "";
        position: absolute;
        inset-inline-start: 1px;
        top: calc(50% - 8px);
        width: 3px;
        height: 16px;
        border-radius: 1.5px;
        background: var(--winui-accent);
        opacity: 0;
        /* SelectedPressed shrinks the pill to ComboBoxItemPillMinScale over 167ms. */
        transition: transform 167ms cubic-bezier(0, 0, 0, 1);
      }
      .option:hover {
        background: var(--winui-subtle-fill-secondary);
      }
      .option:active {
        background: var(--winui-subtle-fill-tertiary);
        color: var(--winui-text-secondary);
      }
      .option[aria-selected="true"],
      .option.highlight {
        background: var(--winui-subtle-fill-secondary);
      }
      .option[aria-selected="true"]::before {
        opacity: 1;
      }
      /* WinUI's HighContrast keeps the selected item's accent identity
         (ComboBoxItemBackgroundSelected -> SystemControlHighlightListAccentLowBrush,
         ComboBox_themeresources.xaml:123); left to the browser the pill flattens to
         white on the white option and the selection reads as none. */
      @media (forced-colors: active) {
        .option[aria-selected="true"]::before {
          forced-color-adjust: none;
          background: Highlight;
        }
      }
      .option[aria-selected="true"]:hover {
        background: var(--winui-subtle-fill-tertiary);
      }
      .option[aria-selected="true"]:active {
        background: var(--winui-subtle-fill-secondary);
      }
      .option[aria-selected="true"]:active::before {
        transform: scaleY(0.625);
      }
      .option:disabled {
        color: var(--winui-text-disabled);
      }
      /* Measure every label so the trigger keeps the widest item's width, as ComboBox does. */
      .measure {
        position: absolute;
        visibility: hidden;
        pointer-events: none;
        white-space: nowrap;
      }
    `,
  ];

  @property() placeholder = "";
  @property({ reflect: true }) selected = "";
  @property({ type: Number, attribute: "selected-index" })
  get selectedIndex() {
    const index = this.options.findIndex((option) => option.value === this.selected);
    return index < 0 ? (this.pendingIndex ?? -1) : index;
  }
  set selectedIndex(index: number) {
    const option = this.options[index];
    this.pendingIndex = option ? null : index;
    if (option && !option.disabled) this.selected = option.value;
  }
  private pendingIndex: number | null = null;
  @property({ attribute: false })
  get selectedValue(): unknown {
    const option = this.options.find((item) => item.value === this.selected);
    return member(option?.data ?? this.customText ?? this.selected, this.selectedValuePath);
  }
  set selectedValue(value: unknown) {
    const option = this.options.find((item) => member(item.data, this.selectedValuePath) === value);
    if (option) this.selected = option.value;
    else {
      this.selected = value == null ? "" : String(value);
      this.customText = value == null ? "" : String(value);
    }
  }
  @property({ attribute: "selected-value-path" }) selectedValuePath = "";
  @property({ attribute: false }) items: unknown[] = [];
  @property({ attribute: "display-member-path" }) displayMemberPath = "";
  @property({ type: Boolean, attribute: "is-editable" }) isEditable = false;
  /** A template function, or the Gallery's CustomComboBoxItemTemplate/ColorTemplate. */
  @property({ attribute: "item-template" }) itemTemplate: string | ((data: unknown) => unknown) =
    "";
  @state() private customText = "";
  @state() private open = false;
  @state() private options: Option[] = [];
  @state() private highlight = -1;

  protected override render() {
    const current = this.options.find((option) => option.value === this.selected);
    if (this.isEditable) {
      return html`
        <div
          class="root"
          part="button"
          role="combobox"
          aria-haspopup="listbox"
          aria-expanded=${this.open}
        >
          <input
            class="value"
            .value=${this.customText || current?.label || this.selected}
            placeholder=${this.placeholder}
            @input=${this.onEdit}
            @keydown=${this.onKeyDown}
          />
          <button
            class="chevron icon ${this.open ? "open" : ""}"
            aria-label="Open options"
            @click=${() => (this.open = !this.open)}
          >
            ${unsafeSVG(iconMarkup("ChevronDown"))}
          </button>
        </div>
        ${this.open ? this.renderList() : null}
        <div class="measure" aria-hidden="true">
          ${this.options.map((option) => html`<span>${option.label}</span>`)}
        </div>
      `;
    }
    return html`
      <button
        class="root"
        part="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded=${this.open}
        @click=${() => (this.open = !this.open)}
        @keydown=${this.onKeyDown}
      >
        <span class="value ${current ? "" : "placeholder"}">
          ${current ? this.content(current) : this.placeholder}
        </span>
        <span class="chevron icon ${this.open ? "open" : ""}" aria-hidden="true"
          >${unsafeSVG(iconMarkup("ChevronDown"))}</span
        >
      </button>
      ${this.open ? this.renderList() : null}
      <div class="measure" aria-hidden="true">
        ${this.options.map((option) => html`<span>${option.label}</span>`)}
      </div>
    `;
  }

  private renderList() {
    return html`
      <div class="list" part="list" role="listbox">
        ${this.options.map(
          (option, index) => html`
            <button
              class="option ${index === this.highlight ? "highlight" : ""}"
              role="option"
              aria-selected=${option.value === this.selected}
              ?disabled=${option.disabled}
              @click=${() => this.choose(option)}
            >
              ${this.content(option)}
            </button>
          `,
        )}
      </div>
    `;
  }

  private content(option: Option) {
    if (typeof this.itemTemplate === "function") return this.itemTemplate(option.data);
    if (this.itemTemplate === "CustomComboBoxItemTemplate") {
      return html`<span class="template-dot"></span>${option.label}`;
    }
    if (this.itemTemplate === "CodeTemplate") {
      /* TemplatesPage.xaml.cs:18-29 builds this template in code: a FontIcon over E734 --
         the star outline the icon set lists under both Favorite and OutlineStar -- at the
         row's own 14px, 8px of spacing before the bound text. */
      return html`<span class="template-star">${unsafeSVG(iconMarkup("OutlineStar"))}</span
        >${option.label}`;
    }
    if (this.itemTemplate === "ColorTemplate") {
      return html`<span class="swatch" style="--swatch-color:${option.value}"></span
        >${option.label}`;
    }
    return option.label;
  }

  private onEdit = (event: Event) => {
    const text = (event.target as HTMLInputElement).value;
    this.customText = text;
    const match = this.options.find((option) => option.label === text && !option.disabled);
    this.selected = match?.value ?? text;
  };

  protected override formValue() {
    return this.selected || null;
  }

  /** The trigger keeps the widest item's width; a hidden page measures zero, so keep watching. */
  private measure() {
    const labels = [...this.renderRoot.querySelectorAll<HTMLElement>(".measure span")];
    if (!labels.length) return;
    const widest = Math.max(...labels.map((label) => label.getBoundingClientRect().width));
    if (!widest) return;
    const width = Math.max(64, Math.ceil(widest) + 52);
    if (this.style.minWidth !== width + "px") this.style.minWidth = width + "px";
  }

  protected override updated(changed: Map<string, unknown>) {
    super.updated(changed);
    if (changed.has("items") || changed.has("displayMemberPath")) this.readOptions();
    this.measure();
    if (changed.has("open") && this.open) {
      /* WinUI marks the selected item every time the list opens. Keeping the
         previous highlight would leave an earlier option marked after a
         selection, so the open re-syncs it -- but only when something is
         selected; with no selection the opening gesture owns the highlight
         (an opening ArrowDown lands on the first item). */
      const selected = this.options.findIndex((option) => option.value === this.selected);
      if (selected >= 0) this.highlight = selected;
      const list = this.renderRoot.querySelector(".list");
      if (list) popupEnter(list, "popup");
    }
  }

  private onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!this.open) {
        this.open = true;
        this.highlight = this.options.findIndex((option) => option.value === this.selected);
        if (this.highlight < 0) this.highlight = 0;
        return;
      }
      const delta = event.key === "ArrowDown" ? 1 : -1;
      this.moveHighlight(delta);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      if (this.open && this.highlight >= 0) this.choose(this.options[this.highlight]);
      else this.open = !this.open;
    } else if (event.key === "Escape") {
      this.open = false;
    } else if (this.open && (event.key === "Home" || event.key === "End")) {
      event.preventDefault();
      this.highlight = event.key === "Home" ? 0 : this.options.length - 1;
    }
  };

  private moveHighlight(delta: number) {
    if (!this.options.length) return;
    let next = this.highlight;
    for (let count = 0; count < this.options.length; count += 1) {
      next = (next + delta + this.options.length) % this.options.length;
      if (!this.options[next].disabled) break;
    }
    this.highlight = next;
  }

  protected override firstUpdated() {
    this.readOptions();
    onChildrenChange(this, () => this.readOptions());
    this.observer = new ResizeObserver(() => this.measure());
    this.observer.observe(this);
    document.addEventListener("pointerdown", this.onPointerDown);
  }

  override disconnectedCallback() {
    this.observer?.disconnect();
    document.removeEventListener("pointerdown", this.onPointerDown);
    super.disconnectedCallback();
  }

  private observer?: ResizeObserver;

  private onPointerDown = (event: PointerEvent) => {
    if (this.open && !event.composedPath().includes(this)) this.open = false;
  };

  private readOptions() {
    const slotted = [...this.querySelectorAll("winui-combo-box-item")].map((item) => {
      const data = item.getAttribute("value") ?? (item.textContent ?? "").trim();
      return {
        value: item.getAttribute("value") ?? (item.textContent ?? "").trim(),
        label: (item.textContent ?? "").trim(),
        disabled: item.hasAttribute("disabled"),
        data,
      };
    });
    const owned = this.items.map((data) => {
      const label = String(member(data, this.displayMemberPath) ?? "");
      return { value: label, label, disabled: false, data };
    });
    this.options = [...owned, ...slotted];
    if (this.pendingIndex !== null) {
      const index = this.pendingIndex;
      this.pendingIndex = null;
      this.selectedIndex = index;
    }
  }

  private choose(option: Option) {
    if (option.disabled) return;
    this.selected = option.value;
    this.customText = "";
    this.open = false;
    this.dispatchEvent(
      new CustomEvent("selection-change", { detail: option.value, bubbles: true, composed: true }),
    );
  }
}

/** A single option. It only carries text and a value; the combo box renders it. */
@customElement("winui-combo-box-item")
export class WinUIComboBoxItem extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: none;
      }
    `,
  ];
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-combo-box": WinUIComboBox;
    "winui-combo-box-item": WinUIComboBoxItem;
  }
}
