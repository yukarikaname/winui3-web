import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property, state } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";
import { computeExpression } from "./number-box-parser.js";

/** `winui-number-box`: NumberBox's text field, spin buttons and expression validation. */
@customElement("winui-number-box")
export class WinUINumberBox extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
        flex-direction: column;
        min-width: 120px;
        /* The TextControl border as the text box carries it: NumberBox's template sets
           TextControlBorderBrush (NumberBox.xaml:10) -- 40% of the theme's base colour, 60%
           on PointerOver (:285) and the accent when Focused (:307) -- one uniform border with
           no bottom edge. Inlined because the token generator's palette is not in this
           checkout. */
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
      .header {
        margin-bottom: 4px;
      }
      .header:empty {
        display: none;
      }
      .root {
        display: flex;
        align-items: stretch;
        width: 100%;
        min-height: 32px;
        border: 1px solid var(--text-control-border);
        border-radius: 4px;
        background: var(--text-control-bg);
        color: var(--winui-text-primary);
        box-sizing: border-box;
      }
      .root:hover {
        background: var(--text-control-bg-hover);
        border-color: var(--text-control-border-hover);
      }
      :host(:focus-within) .root {
        border-color: var(--winui-accent);
      }
      input {
        flex: 1;
        min-width: 0;
        border: 0;
        padding: 3px 6px 6px 10px;
        background: transparent;
        font: inherit;
        color: inherit;
        outline: none;
      }
      .spin,
      .compact-toggle {
        display: grid;
        place-items: center;
        min-width: 32px;
        padding: 0;
        border: 0;
        border-inline-start: 1px solid var(--winui-control-stroke-default);
        background: transparent;
        color: inherit;
        font-size: 12px;
        cursor: default;
      }
      .spin:hover,
      .compact-toggle:hover {
        background: var(--winui-subtle-fill-secondary);
      }
      .spin:disabled {
        color: var(--winui-text-disabled);
      }
      .buttons {
        display: flex;
        flex-direction: column;
        margin: 4px 4px 4px 0;
        border-radius: 4px;
        overflow: hidden;
      }
      .buttons[hidden] {
        display: none;
      }
      .buttons.compact .spin:first-of-type {
        border-bottom: 1px solid var(--winui-control-stroke-default);
      }
      /* SpinButtonsVisible gives the two inline buttons a 72px column. */
      .buttons.inline {
        flex-direction: row;
        width: 72px;
        margin: 4px;
      }
      .compact-toggle {
        margin: 4px 4px 4px 0;
        border-radius: 4px;
      }
    `,
  ];

  @property() header = "";
  @property() placeholder = "";
  @property({ type: Number }) value = Number.NaN;
  @property({ type: Number }) min = -Number.MAX_VALUE;
  @property({ type: Number }) max = Number.MAX_VALUE;
  @property({ type: Number, attribute: "small-change" })
  get smallChange() {
    return this.step;
  }
  set smallChange(value: number) {
    this.step = value;
  }
  /** @deprecated Use small-change. */
  @property({ type: Number }) step = 1;
  @property({ type: Number, attribute: "large-change" }) largeChange = 10;
  @property({ type: Boolean, attribute: "accepts-expression" }) acceptsExpression = false;
  @property({ attribute: "validation-mode" }) validationMode = "invalidinputoverwritten";
  @property({ attribute: "spin-button-placement-mode" }) spinButtonPlacementMode = "hidden";
  @state() private compactOpen = false;

  private text() {
    return Number.isNaN(this.value) ? "" : String(this.value);
  }

  private spinDisabled(direction: number) {
    if (Number.isNaN(this.value)) return true;
    if (this.validationMode.toLowerCase() === "disabled") return false;
    return direction > 0 ? this.value >= this.max : this.value <= this.min;
  }

  private spinButtons(kind: "inline" | "compact") {
    return html`<div class="buttons ${kind}" ?hidden=${kind === "compact" && !this.compactOpen}>
      <button
        class="spin"
        part="up"
        aria-label="Increase"
        ?disabled=${this.spinDisabled(1)}
        @click=${() => this.nudge(1, this.smallChange)}
      >
        ${unsafeSVG(iconMarkup("ChevronUp"))}
      </button>
      <button
        class="spin"
        part="down"
        aria-label="Decrease"
        ?disabled=${this.spinDisabled(-1)}
        @click=${() => this.nudge(-1, this.smallChange)}
      >
        ${unsafeSVG(iconMarkup("ChevronDown"))}
      </button>
    </div>`;
  }

  protected override render() {
    const placement = this.spinButtonPlacementMode.toLowerCase();
    return html`
      <div class="header" part="header">${this.header}</div>
      <div class="root" part="root">
        <input
          type="text"
          inputmode="decimal"
          .value=${this.text()}
          placeholder=${this.placeholder}
          @change=${this.onInput}
          @keydown=${this.onKey}
          @keyup=${this.onKeyUp}
          @wheel=${this.onWheel}
        />
        ${placement === "inline" ? this.spinButtons("inline") : null}
        ${
          placement === "compact"
            ? html`<button
                  class="compact-toggle"
                  part="spin-toggle"
                  aria-label="Spin buttons"
                  aria-expanded=${this.compactOpen}
                  @click=${() => (this.compactOpen = !this.compactOpen)}
                >
                  ${unsafeSVG(iconMarkup("ChevronDown"))}
                </button>
                ${this.spinButtons("compact")}`
            : null
        }
      </div>
    `;
  }

  private onInput = (event: Event) => {
    this.validate(event.target as HTMLInputElement);
  };

  private onKey = (event: KeyboardEvent) => {
    const change = event.key.startsWith("Page") ? this.largeChange : this.smallChange;
    if (["ArrowUp", "PageUp", "ArrowDown", "PageDown"].includes(event.key)) {
      event.preventDefault();
      this.nudge(event.key === "ArrowUp" || event.key === "PageUp" ? 1 : -1, change);
    }
  };

  private onKeyUp = (event: KeyboardEvent) => {
    const input = event.target as HTMLInputElement;
    if (event.key === "Enter") this.validate(input);
    if (event.key === "Escape") input.value = this.text();
  };

  private onWheel = (event: WheelEvent) => {
    if ((this.renderRoot as ShadowRoot).activeElement !== event.target || event.deltaY === 0)
      return;
    event.preventDefault();
    this.nudge(event.deltaY < 0 ? 1 : -1, this.smallChange);
  };

  private validate(input: HTMLInputElement) {
    const text = input.value.trim();
    if (!text) {
      this.setValue(Number.NaN);
      input.value = "";
      return;
    }
    const parsed = this.acceptsExpression ? computeExpression(text) : Number(text);
    const invalid = this.acceptsExpression
      ? parsed === null
      : Number.isNaN(parsed) && text.toLowerCase() !== "nan";
    if (invalid) {
      // NumberBoxValidationMode.Disabled leaves the invalid edit in place.
      if (this.validationMode.toLowerCase() !== "disabled") input.value = this.text();
      return;
    }
    this.setValue(this.coerce(parsed as number));
    // Valid expressions are replaced by their value even when that value did not change.
    input.value = this.text();
  }

  private coerce(next: number): number {
    if (this.validationMode.toLowerCase() === "disabled" || Number.isNaN(next)) return next;
    return Math.min(this.max, Math.max(this.min, next));
  }

  private setValue(next: number) {
    if (Object.is(this.value, next)) return;
    this.value = next;
    this.dispatchEvent(new CustomEvent("change", { detail: next, bubbles: true, composed: true }));
  }

  private nudge(direction: number, change: number) {
    const input = this.renderRoot.querySelector("input");
    // StepValue validates the pending edit before adjusting Value.
    if (input) this.validate(input);
    if (Number.isNaN(this.value)) return;
    this.setValue(this.coerce(this.value + direction * change));
    if (input) {
      input.value = this.text();
      input.setSelectionRange(input.value.length, input.value.length);
    }
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-number-box": WinUINumberBox;
  }
}
