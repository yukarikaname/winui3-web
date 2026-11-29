import { css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { popupEnter } from "../motion/motion.js";

const panel = css`
  :host {
    position: relative;
    display: inline-flex;
  }
  .field {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    width: 100%;
    min-height: 32px;
    padding: 5px 0 7px 12px;
    border: 1px solid var(--winui-control-stroke-default);
    border-bottom-color: var(--winui-control-strong-stroke-default);
    border-radius: 4px;
    background: var(--winui-control-fill-default);
    color: var(--winui-text-primary);
    font: inherit;
    text-align: start;
    cursor: default;
  }
  .field:hover {
    background: var(--winui-control-fill-secondary);
  }
  .glyph {
    margin-inline-end: 12px;
    font-size: 14px;
    color: var(--winui-text-secondary);
  }
  .flyout {
    position: absolute;
    top: calc(100% + 4px);
    inset-inline-start: 0;
    z-index: 30;
    display: flex;
    gap: 4px;
    padding: 8px;
    border: 1px solid var(--winui-surface-stroke-flyout);
    border-radius: 8px;
    background: var(--winui-card-fill);
    box-shadow: 0 8px 16px rgba(0, 0, 0, 0.14);
  }
  .flyout[hidden] {
    display: none;
  }
  .column {
    display: flex;
    flex-direction: column;
    max-height: 240px;
    overflow: auto;
    min-width: 72px;
  }
  .option {
    display: flex;
    align-items: center;
    justify-content: center;
    min-height: 32px;
    padding: 0 8px;
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: var(--winui-text-primary);
    font: inherit;
    cursor: default;
  }
  .option:hover {
    background: var(--winui-subtle-fill-secondary);
  }
  .option[aria-selected="true"] {
    background: var(--winui-accent);
    color: var(--winui-accent-button-foreground);
  }
`;

/**
 * `winui-date-picker`: the field and the three-column flyout a WinUI 3 date picker shows.
 *
 * generic.xaml sizes the control between `DatePickerThemeMinWidth` 296 and
 * `DatePickerThemeMaxWidth` 456; the flyout presents month, day and year as scrolling columns,
 * which is what the loop selectors are. Month names come from the platform's locale.
 */
@customElement("winui-date-picker")
export class WinUIDatePicker extends WinUIElement {
  /* DatePickerThemeMinWidth 296, DatePickerThemeMaxWidth 456. */
  static override styles = [
    resetStyles,
    panel,
    css`
      :host {
        min-width: 296px;
        max-width: 456px;
      }
    `,
  ];

  /** ISO date, e.g. 2026-11-29. */
  @property() value = new Date().toISOString().slice(0, 10);
  @state() private open = false;

  private parts(): { month: string[]; day: string[]; year: string[] } {
    const months = Array.from({ length: 12 }, (_, index) =>
      new Intl.DateTimeFormat(undefined, { month: "long" }).format(new Date(2024, index, 1)),
    );
    const days = Array.from({ length: 31 }, (_, index) => String(index + 1));
    const years = Array.from({ length: 120 }, (_, index) => String(1900 + index));
    return { month: months, day: days, year: years };
  }

  private current(): { year: number; month: number; day: number } {
    const [year, month, day] = this.value.split("-").map((part) => Number.parseInt(part, 10));
    return { year, month: month - 1, day };
  }

  /** A picker's flyout is a popup, so it opens with PopupThemeTransition. */
  protected override updated(changed: Map<string, unknown>) {
    if (!changed.has("open") || !this.open) return;
    const flyout = this.renderRoot.querySelector(".flyout");
    if (flyout) popupEnter(flyout);
  }

  protected override render() {
    const { year, month, day } = this.current();
    const columns = this.parts();
    const label = new Intl.DateTimeFormat(undefined, {
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(new Date(year, month, day));
    return html`
      <button
        class="field"
        part="field"
        aria-haspopup="dialog"
        aria-expanded=${this.open}
        @click=${() => (this.open = !this.open)}
      >
        <span>${label}</span>
        <span class="glyph icon" aria-hidden="true">${unsafeSVG(iconMarkup("Calendar"))}</span>
      </button>
      <div class="flyout" role="dialog" ?hidden=${!this.open}>
        ${(["month", "day", "year"] as const).map(
          (key) =>
            html` <div class="column">
              ${columns[key].map(
                (option, index) =>
                  html` <button
                    class="option"
                    aria-selected=${String(
                      (key === "month" && index === month) ||
                        (key === "day" && index === day - 1) ||
                        (key === "year" && Number(option) === year),
                    )}
                    @click=${() => this.pick(key, index, option)}
                  >
                    ${option}
                  </button>`,
              )}
            </div>`,
        )}
      </div>
    `;
  }

  private pick(key: "month" | "day" | "year", index: number, option: string) {
    const { year, month, day } = this.current();
    const next = { year, month, day };
    if (key === "month") next.month = index;
    if (key === "day") next.day = index + 1;
    if (key === "year") next.year = Number(option);
    const iso = [
      next.year,
      String(next.month + 1).padStart(2, "0"),
      String(next.day).padStart(2, "0"),
    ].join("-");
    this.value = iso;
    this.dispatchEvent(new CustomEvent("change", { detail: iso, bubbles: true, composed: true }));
  }
}

/**
 * `winui-time-picker`: the same field for a time, between `TimePickerThemeMinWidth` 242 and
 * `TimePickerThemeMaxWidth` 456, with hour, minute and day-period columns.
 */
@customElement("winui-time-picker")
export class WinUITimePicker extends WinUIElement {
  /* TimePickerThemeMinWidth 242, TimePickerThemeMaxWidth 456. */
  static override styles = [
    resetStyles,
    panel,
    css`
      :host {
        min-width: 242px;
        max-width: 456px;
      }
    `,
  ];

  /** 24h time, e.g. 14:30. */
  @property() value = "12:00";
  @state() private open = false;

  private current(): { hour: number; minute: number } {
    const [hour, minute] = this.value.split(":").map((part) => Number.parseInt(part, 10));
    return { hour, minute };
  }

  /** A picker's flyout is a popup, so it opens with PopupThemeTransition. */
  protected override updated(changed: Map<string, unknown>) {
    if (!changed.has("open") || !this.open) return;
    const flyout = this.renderRoot.querySelector(".flyout");
    if (flyout) popupEnter(flyout);
  }

  protected override render() {
    const { hour, minute } = this.current();
    const hours = Array.from({ length: 24 }, (_, index) => String(index).padStart(2, "0"));
    const minutes = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, "0"));
    return html`
      <button
        class="field"
        part="field"
        aria-haspopup="dialog"
        aria-expanded=${this.open}
        @click=${() => (this.open = !this.open)}
      >
        <span>${hours[hour]}:${minutes[minute]}</span>
        <span class="glyph icon" aria-hidden="true">${unsafeSVG(iconMarkup("Recent"))}</span>
      </button>
      <div class="flyout" role="dialog" ?hidden=${!this.open}>
        <div class="column">
          ${hours.map(
            (option, index) =>
              html` <button
                class="option"
                aria-selected=${String(index === hour)}
                @click=${() => this.pick("hour", index)}
              >
                ${option}
              </button>`,
          )}
        </div>
        <div class="column">
          ${minutes.map(
            (option, index) =>
              html` <button
                class="option"
                aria-selected=${String(index === minute)}
                @click=${() => this.pick("minute", index)}
              >
                ${option}
              </button>`,
          )}
        </div>
      </div>
    `;
  }

  private pick(part: "hour" | "minute", index: number) {
    const { hour, minute } = this.current();
    const next = part === "hour" ? String(index) : String(hour);
    const rest = part === "minute" ? String(index) : String(minute);
    const iso = next.padStart(2, "0") + ":" + rest.padStart(2, "0");
    this.value = iso;
    this.dispatchEvent(new CustomEvent("change", { detail: iso, bubbles: true, composed: true }));
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-date-picker": WinUIDatePicker;
    "winui-time-picker": WinUITimePicker;
  }
}
