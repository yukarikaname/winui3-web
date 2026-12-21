import { css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";
import { animate, popupEnter } from "../motion/motion.js";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";

const grid = css`
  :host {
    display: inline-block;
    /* CalendarView's default style paints its own surface: Background =
       CalendarViewBackground = ControlFillColorInputActiveBrush, a 1px
       ControlStrokeColorDefaultBrush edge and ControlCornerRadius 4
       (CalendarView_themeresources.xaml:296,312,319; the template's Border binds all three,
       :323). The calendar date picker's flyout rounds the same surface to OverlayCornerRadius
       8 instead, so the radius stays overridable. */
    background: var(--winui-control-fill-input-active);
    border: 1px solid var(--winui-control-stroke-default);
    border-radius: var(--winui-calendar-corner-radius, 4px);
  }
  /* The template's header row leads with the month/year title and keeps the two month
     buttons at the far end (:675-684): the title insets 7px at the start (:75), the next
     button 7px from the far edge with 3px between the buttons (:76-77), and the row sits
     6px below the control's top edge. */
  .head {
    display: flex;
    align-items: center;
    gap: 6px;
    margin: 6px 7px 7px;
  }
  /* With the title hidden there is no flexible child to push the buttons right. */
  .head [part="previous"] {
    margin-inline-start: auto;
  }
  .title {
    flex: 1;
    font-weight: 600;
  }
  .nav {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: var(--winui-text-primary);
    font-size: 12px;
    cursor: default;
  }
  .nav:hover {
    background: var(--winui-subtle-fill-secondary);
  }
  /* The template separates header from views with a one-pixel rule in the control's border
     brush (:685; CalendarViewBorderBrush = ControlStrokeColorDefaultBrush, :21). */
  .rule {
    height: 1px;
    background: var(--winui-control-stroke-default);
  }
  /* The weekday row and the days panel both inset 2px (:703, :721) so the labels stay
     centred over their columns. */
  .weekdays,
  .days {
    display: grid;
    grid-template-columns: repeat(7, 40px);
    gap: 2px;
  }
  .weekdays {
    margin: 2px 2px 0;
  }
  .days {
    margin: 2px;
  }
  /* Each label is a Caption -- a 16px line inside Padding 12 on every side (:69) -- set
     SemiBold (:80) in the primary text colour (CalendarItemForeground, :16, bound at
     :703). */
  .weekdays span {
    display: grid;
    place-items: center;
    height: 40px;
    font-size: 12px;
    font-weight: 600;
    color: var(--winui-text-primary);
  }
  /* CalendarViewDayItem: MinWidth and MinHeight 40 with a 1px margin
     (CalendarView_themeresources.xaml:244-246); the number sits centered in the cell
     (CalendarView.cpp:104-105, the item's own Padding 0,0,0,4 (:247) and the text's 0,3,0,0
     margin cancel to half a pixel, inside snapping). */
  .day {
    display: grid;
    place-items: center;
    position: relative;
    width: 40px;
    height: 40px;
    margin: 1px;
    border: 1px solid transparent;
    border-radius: 20px;
    background: transparent;
    color: var(--winui-text-primary);
    font: inherit;
    cursor: default;
  }
  /* A plain day hovered takes SubtleFillColorSecondary (CalendarViewCalendarItemHoverBackground,
     CalendarView_themeresources.xaml:42). Today's hover would take AccentFillColorSecondary
     (:49), a brush XCP derives from the system accent at runtime with no published value, so a
     hovered today simply keeps the accent fill. */
  .day:hover {
    background: var(--winui-subtle-fill-secondary);
  }
  .day[data-outside="true"] {
    color: var(--winui-text-secondary);
  }
  /* Today fills with the accent and reads in the on-accent colour (TodayBackground :46,
     TodayForeground :11; the rounded chrome on in every dictionary, :62,141,220, paints the
     fill). The selection alone only recolors the text -- GetItemBackgroundBrush has no selected
     branch (CalendarViewBaseItemChrome.cpp:1446) -- with SelectedForeground
     AccentTextFillColorPrimaryBrush (:13), the accent the way hyperlink-button uses it. */
  .day[data-today="true"] {
    background: var(--winui-accent);
    color: var(--winui-text-on-accent);
  }
  .day[data-selected="true"] {
    color: var(--winui-accent);
  }
  /* A day that is both keeps the fill and gains the one-pixel inner ring that tells the two
     states apart (TodaySelectedInnerBorderBrush :35, a pixel thick per the template's
     CalendarItemBorderThickness :311 and inset by the same, the chrome's margin). */
  .day[data-today="true"][data-selected="true"] {
    color: var(--winui-text-on-accent);
  }
  .day[data-today="true"][data-selected="true"]::after {
    content: "";
    position: absolute;
    inset: 0;
    border: 1px solid var(--winui-text-on-accent);
    border-radius: 19px;
    pointer-events: none;
  }
`;

interface DayCell {
  iso: string;
  label: number;
  outside: boolean;
  today: boolean;
  selected: boolean;
}

function iso(date: Date): string {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

/**
 * `winui-calendar-view`: the month grid.
 *
 * generic.xaml's CalendarViewDayItem is at least 40x40 with a 1px margin. Today fills with the
 * accent and reads in the on-accent colour; the selection alone only recolors the text, and a
 * day that is both keeps the fill behind a one-pixel inner ring. Days outside the month use the
 * secondary text colour. The week starts on the locale's first day when the platform reports one.
 */
@customElement("winui-calendar-view")
export class WinUICalendarView extends WinUIElement {
  static override styles = [resetStyles, grid];

  /** ISO date of the selected day in Single mode. */
  @property() value = iso(new Date());
  /** CalendarView.SelectedDates, used in Multiple mode. */
  @property({ type: Array }) selectedDates: string[] = [];
  /** CalendarViewSelectionMode: None, Single or Multiple. */
  @property({ attribute: "selection-mode" }) selectionMode = "single";
  /* The Gallery's page binds both from checkboxes that start checked; the framework's
     dependency-property registration is not in this checkout, so the element starts at the
     sample's initial state. IsGroupLabelVisible names the month header the way the multi-month
     view names its groups; IsOutOfScopeEnabled marks the neighbouring months' days out of scope
     (CalendarView_Partial.cpp: UpdateItemsScopeState) -- off, they render in scope. */
  @property({ type: Boolean, reflect: true, attribute: "is-group-label-visible" })
  isGroupLabelVisible = true;
  @property({ type: Boolean, reflect: true, attribute: "is-out-of-scope-enabled" })
  isOutOfScopeEnabled = true;
  /** ISO month to show, e.g. 2026-11. Defaults to the value's month. */
  @property() month = "";
  /* CalendarViewPage.xaml.cs fills the identifier combo from Windows.Globalization's
     CalendarIdentifiers and the page binds the selection to CalendarIdentifier; the Gallery's
     Language combo binds the selected LanguageList code to Language. The port renders the
     Gregorian grid only -- the per-calendar date math (Hebrew, Hijri, Japanese, Korean,
     Persian, Thai and UmAlQura month lengths and era labels) is not carried yet -- so both
     properties are stored and reflected for the binding, and the Gregorian month follows the
     platform locale's language until the calendar rendering lands. */
  @property({ attribute: "calendar-identifier", reflect: true }) calendarIdentifier = "Gregorian";
  @property({ reflect: true }) language = "";
  @state() private offset = 0;
  private displayMonth = "";

  private mode() {
    return this.selectionMode.toLowerCase();
  }

  private dates() {
    if (this.mode() === "multiple") return this.selectedDates;
    return this.mode() === "single" && this.value ? [this.value] : [];
  }

  protected override willUpdate(changed: Map<PropertyKey, unknown>) {
    if (changed.has("month") || (changed.has("value") && this.value)) {
      // Selection changes must not reset DisplayDate when the last selected date is removed.
      this.displayMonth = this.month || this.value.slice(0, 7) || this.displayMonth;
    }
    if (changed.has("value") && this.mode() === "single") {
      this.selectedDates = this.value ? [this.value] : [];
    }
    if (!changed.has("selectionMode")) return;
    // CalendarView::OnSelectionModeChanged clears None and keeps only the first Single date.
    if (this.mode() === "none") {
      this.value = "";
      this.selectedDates = [];
    } else if (this.mode() === "single") {
      const first = this.selectedDates[0] ?? this.value;
      this.value = first ?? "";
      this.selectedDates = first ? [first] : [];
    } else if (!this.selectedDates.length && this.value) {
      this.selectedDates = [this.value];
    }
  }

  private firstDayOfWeek(): number {
    const locale = new Intl.Locale(navigator.language) as Intl.Locale & {
      weekInfo?: { firstDay: number };
    };
    // Intl's firstDay is 1 for Monday .. 7 for Sunday; the grid is Sunday-first.
    return locale.weekInfo ? locale.weekInfo.firstDay % 7 : 0;
  }

  private shown(): { year: number; month: number } {
    // A null Date leaves the grid on the current month while PlaceholderText is shown.
    const base =
      this.month || this.displayMonth || this.value.slice(0, 7) || iso(new Date()).slice(0, 7);
    const [year, month] = base.split("-").map((part) => Number.parseInt(part, 10));
    const date = new Date(year, month - 1 + this.offset, 1);
    return { year: date.getFullYear(), month: date.getMonth() };
  }

  private cells(): DayCell[] {
    const { year, month } = this.shown();
    const first = new Date(year, month, 1);
    const start = (first.getDay() - this.firstDayOfWeek() + 7) % 7;
    const today = iso(new Date());
    const selected = this.dates();
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(year, month, index - start + 1);
      return {
        iso: iso(date),
        label: date.getDate(),
        // With the out-of-scope marking off, neighbouring months' days render in scope.
        outside: this.isOutOfScopeEnabled && date.getMonth() !== month,
        today: iso(date) === today,
        selected: selected.includes(iso(date)),
      };
    });
  }

  protected override render() {
    const { year, month } = this.shown();
    const title = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(
      new Date(year, month, 1),
    );
    const weekdays = Array.from({ length: 7 }, (_, index) => {
      const day = (this.firstDayOfWeek() + index) % 7;
      return new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(
        new Date(2024, 0, 7 + day),
      );
    });
    return html`
      <div class="head">
        ${this.isGroupLabelVisible ? html`<span class="title">${title}</span>` : null}
        <button
          class="nav flip"
          part="previous"
          aria-label="Previous month"
          @click=${() => (this.offset -= 1)}
        >
          ${unsafeSVG(iconMarkup("ChevronLeft"))}
        </button>
        <button class="nav flip" part="next" aria-label="Next month" @click=${() => this.step(1)}>
          ${unsafeSVG(iconMarkup("ChevronRight"))}
        </button>
      </div>
      <div class="rule"></div>
      <div class="weekdays">${weekdays.map((name) => html`<span>${name}</span>`)}</div>
      <div class="days">
        ${this.cells().map(
          (cell) => html`
            <button
              class="day"
              data-date=${cell.iso}
              data-outside=${String(cell.outside)}
              data-today=${String(cell.today)}
              data-selected=${String(cell.selected)}
              @click=${() => this.pick(cell.iso)}
            >
              ${cell.label}
            </button>
          `,
        )}
      </div>
    `;
  }

  /** ViewChanging fades the header in over 167ms while the month changes. */
  private step(direction: number) {
    this.offset += direction;
    const title = this.renderRoot.querySelector(".title");
    if (title) {
      animate(
        title,
        [{ opacity: "0" }, { opacity: "1" }],
        { duration: 167, easing: "standard" },
        "header",
      );
    }
  }

  private pick(day: string) {
    if (this.mode() === "none") return;
    const before = this.dates();
    const removing = before.includes(day);
    if (this.mode() === "single") {
      this.value = removing ? "" : day;
      this.selectedDates = this.value ? [this.value] : [];
    } else {
      this.selectedDates = removing ? before.filter((date) => date !== day) : [...before, day];
      this.value = this.selectedDates[0] ?? "";
    }
    const detail = {
      addedDates: removing ? [] : [day],
      removedDates: removing
        ? [day]
        : before.filter((date) => this.mode() === "single" && date !== day),
    };
    this.dispatchEvent(
      new CustomEvent("selected-dates-change", { detail, bubbles: true, composed: true }),
    );
    this.dispatchEvent(
      new CustomEvent("change", {
        detail: this.mode() === "multiple" ? [...this.selectedDates] : this.value,
        bubbles: true,
        composed: true,
      }),
    );
  }
}

/**
 * `winui-calendar-date-picker`: the calendar field, between 296 and 456 wide like the date picker,
 * that opens the month grid instead of the three columns.
 */
@customElement("winui-calendar-date-picker")
export class WinUICalendarDatePicker extends WinUIElement {
  static override styles = [
    resetStyles,
    grid,
    css`
      :host {
        position: relative;
        min-width: 296px;
        max-width: 456px;
      }
      .field {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        width: 100%;
        min-height: 32px;
        padding: 5px 0 7px 12px;
        /* CalendarDatePickerBorderBrush is ControlElevationBorderBrush
           (CalendarDatePicker_themeresources.xaml:24) -- a three-pixel gradient into
           ControlStrokeColorDefault that covers the rest of a 32px edge, and its PointerOver
           state names the same brush (:25), so the hover changes no border colour. The dark
           bottom edge had no source. */
        border: 1px solid var(--winui-control-stroke-default);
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
      .flyout {
        position: absolute;
        top: calc(100% + 4px);
        inset-inline-start: 0;
        z-index: 30;
        /* The picker's flyout presenter is stripped to the calendar itself: Padding 0,
           BorderThickness 0, OverlayCornerRadius 8 (CalendarDatePicker_themeresources.xaml:190-193);
           the visible edge and rounding belong to the CalendarView inside, which the template
           rounds to OverlayCornerRadius 8 as well (:203). */
        --winui-calendar-corner-radius: 8px;
        border-radius: 8px;
        /* The presenter still carries FlyoutPresenterBackground =
           AcrylicInAppFillColorDefaultBrush (FlyoutPresenter_themeresources.xaml:5,15); the
           calendar's own fill covers it except where that fill is translucent. */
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
    `,
  ];

  /** PlaceholderText, shown while Date is null. */
  @property({ attribute: "placeholder-text" }) placeholderText = "Pick a date";
  @property() value = "";
  @state() private open = false;

  /** The calendar hangs in a flyout, so it opens with PopupThemeTransition. */
  protected override updated(changed: Map<string, unknown>) {
    if (!changed.has("open") || !this.open) return;
    const flyout = this.renderRoot.querySelector(".flyout");
    if (flyout) popupEnter(flyout);
  }

  protected override render() {
    // CalendarDatePicker shows PlaceholderText until CalendarView supplies a Date.
    const label = this.value
      ? new Intl.DateTimeFormat(undefined, {
          year: "numeric",
          month: "short",
          day: "numeric",
        }).format(new Date(this.value))
      : this.placeholderText;
    return html`
      <button
        class="field"
        part="field"
        aria-haspopup="dialog"
        aria-expanded=${this.open}
        @click=${() => (this.open = !this.open)}
      >
        <span>${label}</span>
        <span class="nav icon" aria-hidden="true">${unsafeSVG(iconMarkup("Calendar"))}</span>
      </button>
      <div class="flyout" role="dialog" ?hidden=${!this.open}>
        <winui-calendar-view
          selection-mode="single"
          .value=${this.value}
          @change=${(event: CustomEvent<string>) => {
            // CalendarDatePicker::OnSelectedDatesChanged closes only for an added date.
            if (!event.detail) return;
            this.value = event.detail;
            this.open = false;
            this.dispatchEvent(
              new CustomEvent("change", { detail: this.value, bubbles: true, composed: true }),
            );
          }}
        ></winui-calendar-view>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-calendar-view": WinUICalendarView;
    "winui-calendar-date-picker": WinUICalendarDatePicker;
  }
}
