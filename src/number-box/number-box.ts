import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";

/**
 * `winui-number-box`: a text field with spin buttons.
 *
 * NumberBox.xaml: `NumberBoxMinWidth` 120, the field keeps `TextControlThemePadding` 10,3,6,6, and
 * each spin button is a RepeatButton of MinWidth 32 with `NumberBoxSpinButtonBorderThickness`
 * 0,1,1,1, a 12px chevron (E70E up, E70D down) and a 4px margin. Small change steps the value by
 * `step`, clamped to `min` and `max`.
 */
@customElement("winui-number-box")
export class WinUINumberBox extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
        min-width: 120px;
      }
      .root {
        display: flex;
        align-items: stretch;
        width: 100%;
        min-height: 32px;
        border: 1px solid var(--winui-control-stroke-default);
        border-bottom-color: var(--winui-control-strong-stroke-default);
        border-radius: 4px;
        background: var(--winui-control-fill-default);
        color: var(--winui-text-primary);
        box-sizing: border-box;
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
      .spin {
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
      .spin:first-of-type {
        border-bottom: 1px solid var(--winui-control-stroke-default);
      }
      .spin:hover {
        background: var(--winui-subtle-fill-secondary);
      }
      .buttons {
        display: flex;
        flex-direction: column;
        margin: 4px 4px 4px 0;
        border-radius: 4px;
        overflow: hidden;
      }
    `,
  ];

  @property({ type: Number }) value = 0;
  @property({ type: Number }) min = Number.NEGATIVE_INFINITY;
  @property({ type: Number }) max = Number.POSITIVE_INFINITY;
  @property({ type: Number }) step = 1;

  protected override render() {
    return html`
      <div class="root" part="root">
        <input
          type="text"
          inputmode="decimal"
          .value=${String(this.value)}
          @change=${this.onInput}
          @keydown=${this.onKey}
        />
        <div class="buttons">
          <button class="spin" part="up" aria-label="Increase" @click=${() => this.nudge(1)}>
            ▲
          </button>
          <button class="spin" part="down" aria-label="Decrease" @click=${() => this.nudge(-1)}>
            ▼
          </button>
        </div>
      </div>
    `;
  }

  private onInput = (event: Event) => {
    const parsed = Number.parseFloat((event.target as HTMLInputElement).value);
    if (Number.isFinite(parsed)) {
      this.value = this.clamp(parsed);
      this.dispatchEvent(
        new CustomEvent("change", { detail: this.value, bubbles: true, composed: true }),
      );
    }
  };

  private onKey = (event: KeyboardEvent) => {
    if (event.key === "ArrowUp") {
      event.preventDefault();
      this.nudge(1);
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      this.nudge(-1);
    }
  };

  private clamp(next: number): number {
    return Math.min(this.max, Math.max(this.min, next));
  }

  private nudge(direction: number) {
    this.value = this.clamp(this.value + direction * this.step);
    this.dispatchEvent(
      new CustomEvent("change", { detail: this.value, bubbles: true, composed: true }),
    );
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-number-box": WinUINumberBox;
  }
}
