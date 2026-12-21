/* XamlResourcesPage.xaml.cs:15-22 -- the constructor assigns the brushes to two
   contrasting borders, and the dump carries neither (the XAML sets no
   Background/Foreground): OneTimeLookupBorder reads the application resources
   once and keeps the value from when it was read, even after a theme switch;
   the ThemeResourceBinding border re-resolves on every ActualTheme change.
   Without the code-behind the page showed two empty boxes where the gallery
   shows the accent contrast the example exists to teach. */
export function bindXamlResourcesSample(names: Map<string, HTMLElement>) {
  const token = (name: string) =>
    getComputedStyle(document.documentElement).getPropertyValue(name).trim();

  /* The one-time lookup: the value read at load, kept as a literal so the theme
     switch leaves it stale -- exactly what the page's caption describes. */
  const oneTimeBorder = names.get("OneTimeLookupBorder");
  const oneTimeText = names.get("OneTimeLookupText");
  if (oneTimeBorder) oneTimeBorder.style.background = token("--winui-accent");
  if (oneTimeText) oneTimeText.style.color = token("--winui-text-on-accent");

  /* The theme-resource binding: the token itself, so the theme switch moves it. */
  const boundBorder = names.get("ThemeResourceBindingBorder");
  const boundText = names.get("ThemeResourceBindingText");
  if (boundBorder) boundBorder.style.background = "var(--winui-accent)";
  if (boundText) boundText.style.color = "var(--winui-text-on-accent)";
}
