// AppNotificationPage.xaml.cs and BadgeNotificationManagerPage.xaml.cs carry their combos'
// items from code-behind -- the sound event list (AppNotificationPage.xaml.cs:15-23, selection
// Default at line 24) and every BadgeNotificationGlyph value (BadgeNotificationManagerPage
// .xaml.cs:15-16, selection Activity) -- and the dump keeps neither. The selections feed
// OS-level notifications the port does not have, so filling the combos is about the page
// looking like the page.
const SOUND_EVENTS = ["Default", "IM", "Reminder", "SMS", "Alarm", "Call"];
// BadgeNotificationGlyph, WindowsAppSDK dev/Notifications/BadgeNotifications/BadgeNotifications.idl.
const GLYPHS = [
  "None",
  "Activity",
  "Alarm",
  "Alert",
  "Attention",
  "Available",
  "Away",
  "Busy",
  "Error",
  "NewMessage",
  "Paused",
  "Playing",
  "Unavailable",
];

export function bindNotificationSamples(names: Map<string, HTMLElement>) {
  const fill = (name: string, values: string[], selected: number) => {
    const combo = names.get(name);
    if (!combo) return;
    combo.replaceChildren(
      ...values.map((value) => {
        const item = document.createElement("winui-combo-box-item");
        item.setAttribute("value", value);
        item.textContent = value;
        return item;
      }),
    );
    (combo as HTMLElement & { selectedIndex: number }).selectedIndex = selected;
  };
  fill("AppNotificationSoundEventsCombo", SOUND_EVENTS, 0);
  fill("BadgeNotificationGlyphsCombo", GLYPHS, 1);
}
