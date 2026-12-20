// CalendarViewPage.xaml.cs fills the page's two combos from code-behind: calendarIdentifier
// from the ten Windows.Globalization.CalendarIdentifiers with Gregorian selected, and the
// Language combo from LanguageList().Languages -- Name/Code pairs whose ItemTemplate shows
// the Name and whose SelectionChanged handler binds the Code to CalendarView.Language. The
// dump keeps neither list, so the binder fills them from the generated data and mirrors the
// initial selections onto the calendar the way the constructor and the handler do.
import { calendarIdentifiers, calendarLanguages } from "./calendar-view-data.generated.js";

export function bindCalendarViewSample(names: Map<string, HTMLElement>) {
  const calendar = names.get("Control1");
  if (!calendar || calendar.tagName.toLowerCase() !== "winui-calendar-view") return;
  const target = calendar as HTMLElement & {
    calendarIdentifier?: string;
    language?: string;
  };

  const identifierCombo = names.get("calendarIdentifier");
  if (identifierCombo) {
    identifierCombo.replaceChildren(
      ...calendarIdentifiers.map((identifier) => {
        const item = document.createElement("winui-combo-box-item");
        item.setAttribute("value", identifier);
        item.textContent = identifier;
        return item;
      }),
    );
    /* The constructor selects Gregorian; the dump's OneWay binding carries later selections
       onto the calendar -- bind.ts applies them when the combo reports one. */
    (identifierCombo as HTMLElement & { selectedIndex: number }).selectedIndex = 0;
    target.calendarIdentifier = "Gregorian";
  }

  const languageCombo = names.get("calendarLanguages");
  if (languageCombo) {
    languageCombo.replaceChildren(
      ...calendarLanguages.map((language) => {
        const item = document.createElement("winui-combo-box-item");
        item.setAttribute("value", language.Code);
        item.textContent = language.Name;
        return item;
      }),
    );
    // SelectedIndex 0 is English, and the page's SelectionChanged runs for that first
    // selection, so the initial code lands on the calendar too.
    (languageCombo as HTMLElement & { selectedIndex: number }).selectedIndex = 0;
    target.language = "en";
    languageCombo.addEventListener("selection-change", (event) => {
      const code = String((event as CustomEvent).detail ?? "");
      if (code) target.language = code;
    });
  }
}
