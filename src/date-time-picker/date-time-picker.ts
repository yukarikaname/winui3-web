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
    /* The picker fields wear the TextControl border: DatePickerButtonBorderBrush
       (generic.xaml:814) and TimePickerButtonBorderBrush (:838) are both
       SystemControlForegroundBaseMediumLow -- 40% of the theme's base colour, 60% on
       PointerOver (:815, :839). The dark bottom edge had no source. Inlined because the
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
    justify-content: space-between;
    gap: 8px;
    width: 100%;
    min-height: 32px;
    padding: 5px 0 7px 12px;
    border: 1px solid var(--text-control-border);
    border-radius: 4px;
    background: var(--text-control-bg);
    color: var(--winui-text-primary);
    font: inherit;
    text-align: start;
    cursor: default;
  }
  .field:hover {
    background: var(--text-control-bg-hover);
    border-color: var(--text-control-border-hover);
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
    /* Both flyout presenters round to ControlCornerRadius 4, not the generic flyout's 8
       (DatePicker_themeresources.xaml:272, TimePicker_themeresources.xaml:270;
       CornerRadius_themeresources.xaml:5). */
    border-radius: 4px;
    /* DatePickerFlyoutPresenterBackground and TimePickerFlyoutPresenterBackground are
       AcrylicBackgroundFillColorDefaultBrush -- the in-app acrylic fill (AcrylicBrush_themeresources.xaml:43,95),
       the recipe the flyout presenter already uses. */
    background: color-mix(
      in srgb,
      var(--winui-acrylic-inapp-tint) calc(var(--winui-acrylic-inapp-luminosity) * 100%),
      transparent
    );
    -webkit-backdrop-filter: blur(var(--winui-acrylic-blur)) saturate(1.1);
    backdrop-filter: blur(var(--winui-acrylic-blur)) saturate(1.1);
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
 * which is what the loop selectors are. Month names come from the platform's locale. The real
 * flyout content is the platform's own -- DatePicker loads its selection UI from the phone
 * module (XamlControlsGetDatePickerSelection, DatePicker_Partial.cpp:823) -- so the columns
 * approximate a face the sources do not publish.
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
  /** DatePicker.DayFormat; the gallery uses day.integer and dayofweek.abbreviated. */
  @property({ attribute: "day-format" }) dayFormat = "{day.integer}";
  @property({
    type: Boolean,
    attribute: "year-visible",
    converter: { fromAttribute: (value) => value !== null && value !== "false" },
  })
  yearVisible = true;
  @state() private open = false;

  private dayLabel(year: number, month: number, day: number) {
    const date = new Date(year, month, day);
    const replacements: Record<string, string> = {
      "{day.integer}": String(day),
      "{dayofweek.abbreviated}": new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(
        date,
      ),
    };
    // A leading {} is XAML's escape for a format string beginning with a placeholder.
    return this.dayFormat
      .replace(/^\{\}/, "")
      .replace(/\{day\.integer\}|\{dayofweek\.abbreviated\}/g, (token) => replacements[token]);
  }

  private parts(): { month: string[]; day: string[]; year: string[] } {
    const { year, month } = this.current();
    const months = Array.from({ length: 12 }, (_, index) =>
      new Intl.DateTimeFormat(undefined, { month: "long" }).format(new Date(2024, index, 1)),
    );
    // DatePicker::GenerateDays formats the real days of the selected month.
    const days = Array.from({ length: new Date(year, month + 1, 0).getDate() }, (_, index) =>
      this.dayLabel(year, month, index + 1),
    );
    const years = Array.from({ length: 201 }, (_, index) => String(year - 100 + index));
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
    const date = new Date(year, month, day);
    const label = new Intl.DateTimeFormat(undefined, {
      ...(this.yearVisible ? { year: "numeric" } : {}),
      month: "long",
      day: "numeric",
    })
      .formatToParts(date)
      .map((part) => (part.type === "day" ? this.dayLabel(year, month, day) : part.value))
      .join("");
    const keys = this.yearVisible
      ? (["month", "day", "year"] as const)
      : (["month", "day"] as const);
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
        ${keys.map(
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
    next.day = Math.min(next.day, new Date(next.year, next.month + 1, 0).getDate());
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
 * `TimePickerThemeMaxWidth` 456, with hour, minute and day-period columns. The gallery's
 * flyout content is the platform's own -- TimePicker loads its selection UI from the phone
 * module (XamlControlsGetTimePickerSelection, TimePicker_Partial.cpp:559) -- so the columns
 * approximate it; the option's accent stands in for the presenter's highlight, whose brush
 * (AccentAAFillColorDefault, TimePicker_themeresources.xaml:27) is accent-derived at runtime
 * and published nowhere.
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
  @property({ attribute: "clock-identifier" }) clockIdentifier = "";
  @property({ type: Number, attribute: "minute-increment" }) minuteIncrement = 1;
  @state() private open = false;

  private twelveHour() {
    if (this.clockIdentifier) return this.clockIdentifier.toLowerCase() === "12hourclock";
    return (
      new Intl.DateTimeFormat(undefined, { hour: "numeric" }).resolvedOptions().hour12 === true
    );
  }

  private increment() {
    // TimePicker::GetAdjustedMinuteIncrement: zero means one option, at minute zero.
    return this.minuteIncrement === 0 ? 60 : this.minuteIncrement;
  }

  private current(): { hour: number; minute: number } {
    const [hour, minute] = this.value.split(":").map((part) => Number.parseInt(part, 10));
    return { hour, minute };
  }

  protected override willUpdate(changed: Map<PropertyKey, unknown>) {
    if (!changed.has("value") && !changed.has("minuteIncrement")) return;
    const { hour, minute } = this.current();
    if (!Number.isFinite(hour) || !Number.isFinite(minute)) return;
    // TimePicker::CheckAndCoerceTime rounds down to the nearest valid increment.
    const coerced =
      String(hour).padStart(2, "0") +
      ":" +
      String(minute - (minute % this.increment())).padStart(2, "0");
    if (coerced !== this.value) this.value = coerced;
  }

  /** A picker's flyout is a popup, so it opens with PopupThemeTransition. */
  protected override updated(changed: Map<string, unknown>) {
    if (!changed.has("open") || !this.open) return;
    const flyout = this.renderRoot.querySelector(".flyout");
    if (flyout) popupEnter(flyout);
  }

  protected override render() {
    const { hour, minute } = this.current();
    const twelveHour = this.twelveHour();
    const hours = Array.from({ length: twelveHour ? 12 : 24 }, (_, index) =>
      twelveHour ? String(index === 0 ? 12 : index) : String(index).padStart(2, "0"),
    );
    const minutes = Array.from({ length: Math.floor(59 / this.increment()) + 1 }, (_, index) =>
      String(index * this.increment()).padStart(2, "0"),
    );
    const periods = [0, 12].map(
      (value) =>
        new Intl.DateTimeFormat(undefined, { hour: "numeric", hour12: true })
          .formatToParts(new Date(2024, 0, 1, value))
          .find((part) => part.type === "dayPeriod")?.value ?? "",
    );
    const label = new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit",
      hourCycle: twelveHour ? "h12" : "h23",
    }).format(new Date(2024, 0, 1, hour, minute));
    return html`
      <button
        class="field"
        part="field"
        aria-haspopup="dialog"
        aria-expanded=${this.open}
        @click=${() => (this.open = !this.open)}
      >
        <span>${label}</span>
        <span class="glyph icon" aria-hidden="true">${unsafeSVG(iconMarkup("Clock"))}</span>
      </button>
      <div class="flyout" role="dialog" ?hidden=${!this.open}>
        <div class="column">
          ${hours.map(
            (option, index) =>
              html` <button
                class="option"
                aria-selected=${String(index === hour % (twelveHour ? 12 : 24))}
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
                aria-selected=${String(index * this.increment() === minute)}
                @click=${() => this.pick("minute", index * this.increment())}
              >
                ${option}
              </button>`,
          )}
        </div>
        ${
          twelveHour
            ? html`<div class="column period">
                ${periods.map(
                  (option, index) =>
                    html`<button
                      class="option"
                      aria-selected=${String((hour >= 12 ? 1 : 0) === index)}
                      @click=${() => this.pick("period", index)}
                    >
                      ${option}
                    </button>`,
                )}
              </div>`
            : null
        }
      </div>
    `;
  }

  private pick(part: "hour" | "minute" | "period", index: number) {
    const { hour, minute } = this.current();
    const selectedHour =
      part === "period"
        ? (hour % 12) + index * 12
        : part === "hour" && this.twelveHour()
          ? index + (hour >= 12 ? 12 : 0)
          : part === "hour"
            ? index
            : hour;
    const next = String(selectedHour);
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
