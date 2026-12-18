/* NavigationView_themeresources.xaml and NavigationView.xaml pane metrics. */
export const paneStyles = `
  :host {
    display: flex;
    flex-direction: column;
    /* Safari's automatic dark mode darkens a pane that declares light only; the pane supports
       both themes through its tokens, so tell it so. */
    color-scheme: light dark;
    width: 48px;
    height: 100%;
    overflow: hidden;
    /* NavigationViewDefaultPaneBackground is AcrylicInAppFillColorDefaultBrush. */
    /* SplitViewPaneAnimationCloseDuration is 100ms. */
    transition: width 100ms var(--winui-ease-standard);
  }
  /*
   * Compact mode is SplitView's CompactOverlay: the 48px pane overlays the content, and opening
   * it overlays the full 320px instead of pushing the page. Minimal hides the rail entirely.
   */
  :host([overlay]) {
    position: absolute;
    top: 0;
    inset-inline-start: 0;
    height: 100%;
    z-index: 30;
  }
  :host([overlay][open]) {
    box-shadow: 0 8px 16px rgba(0, 0, 0, 0.14);
  }
  :host([minimal]:not([open])) {
    width: 0;
  }
  /* Open pane: NavigationViewOpenPaneThemeLength, used when the pane is expanded. */
  :host([open]) {
    width: 320px;
    border-inline-end: 1px solid var(--winui-card-stroke);
    /* OverlayCornerRadius, on the pane's trailing edge. */
    border-start-end-radius: 8px;
    border-end-end-radius: 8px;
    /* SplitViewPaneAnimationOpenDuration is 200ms. */
    transition-duration: 200ms;
  }
  :host([open]) nav {
    align-items: stretch;
  }
  /* NavigationViewPaneContentGridMargin is -1,3 and the item margin is 4,2. */
  nav {
    display: flex;
    flex-direction: column;
    align-items: center;
    width: 100%;
    flex: 1;
    min-height: 0;
    padding: 3px 0;
    /* NavigationView wraps the pane in a ScrollViewer with VerticalScrollBarVisibility=Auto,
       so a long menu scrolls instead of being clipped by the shell. */
    overflow-y: auto;
    overflow-x: hidden;
    overscroll-behavior: contain;
    /* NavigationViewDefaultPaneBackground is AcrylicInAppFillColorDefaultBrush. The fallback
       colour sits on the pane element: Safari does not paint a :host background here. */
    background-color: var(--winui-acrylic-inapp-fallback);
  }
  /* Slotted items are not stretched by the slot itself; without this the open pane's rows
     collapse to their label width. */
  ::slotted(winui-navigation-item),
  ::slotted(winui-navigation-header) {
    width: 100%;
  }
  /* PaneTitleHolder is 40px; NavigationViewItemHeaderTextStyle is 14px SemiBold. */
  .pane-title {
    display: flex;
    align-items: center;
    flex: none;
    height: 40px;
    margin: 0 16px;
    font-size: 14px;
    line-height: 20px;
    font-weight: 600;
    white-space: nowrap;
  }
  .back {
    display: grid;
    place-items: center;
    align-self: flex-start;
    width: 40px;
    height: 36px;
    margin: 2px 4px;
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: var(--winui-text-primary);
  }
  .auto-suggest:empty,
  .pane-custom-content:empty,
  .pane-footer:empty {
    display: none;
  }
  /* The footer (Settings) is a fixed pane row in the source, not part of the scrolled list. */
  ::slotted(winui-navigation-item[footer]),
  ::slotted(winui-navigation-item[slot="footer"]) {
    margin-top: auto;
    position: sticky;
    bottom: 0;
    background: var(--winui-acrylic-inapp-fallback);
  }
  /*
   * Top mode (PaneDisplayMode="Top"): a 48px strip (NavigationViewTopPaneHeight) whose items sit
   * in a row with a 4px outer margin (TopNavigationViewTopNavGridMargin). The separator header
   * is a horizontal rule in left mode only.
   */
  :host([pane-display-mode="top"]) {
    width: 100%;
    height: 48px;
    border-inline-end: 0;
    border-bottom: 1px solid var(--winui-card-stroke);
  }
  :host([pane-display-mode="top"]) nav {
    flex-direction: row;
    align-items: stretch;
    gap: 0;
    padding: 0 4px;
  }
  /* Top items are sized by their label; the open pane's width: 100% would stretch them and
     leave the selected fill wider than the tab. */
  :host([pane-display-mode="top"]) ::slotted(winui-navigation-item) {
    width: auto;
  }
  :host([pane-display-mode="top"]) ::slotted(winui-navigation-header) {
    display: none;
  }
  :host([pane-display-mode="top"]) ::slotted(winui-navigation-item[footer]),
  :host([pane-display-mode="top"]) ::slotted(winui-navigation-item[slot="footer"]) {
    margin-top: 0;
    margin-inline-start: auto;
  }

  /* NavigationView.xaml's SplitView has a pane and a separate ContentPresenter. Keep the
     original pane-only host metrics until a named content child is actually present. */
  .pane-shell {
    display: flex;
    flex-direction: column;
    width: 100%;
    height: 100%;
    transition: width 100ms var(--winui-ease-standard);
  }
  .navigation-content {
    position: absolute;
    inset: 0;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    overflow: hidden;
    background: var(--winui-solid-base);
  }
  :host(:not([has-content])) .navigation-content {
    display: none;
  }
  .navigation-header {
    min-height: 40px;
    /* NavigationViewHeaderMargin is 56,44,0,0; the title style is 28px SemiBold. */
    margin: 44px 0 0 56px;
    font-size: 28px;
    line-height: 36px;
    font-weight: 600;
  }
  .navigation-body {
    min-height: 0;
    overflow: auto;
  }
  ::slotted([slot="content"]) {
    height: 100%;
  }
  :host([has-content]) {
    position: relative;
    width: 100%;
    border: 0;
    border-radius: 0;
    box-shadow: none;
  }
  :host([has-content]) .pane-shell {
    position: relative;
    z-index: 1;
    width: 48px;
  }
  :host([has-content][open]) .pane-shell {
    width: 320px;
    border-inline-end: 1px solid var(--winui-card-stroke);
    border-start-end-radius: 8px;
    border-end-end-radius: 8px;
    transition-duration: 200ms;
  }
  :host([has-content][minimal]:not([open])) {
    width: 100%;
  }
  :host([has-content][minimal]:not([open])) .pane-shell {
    width: 0;
  }
  :host([has-content][overlay]) .pane-shell {
    position: absolute;
    top: 0;
    inset-inline-start: 0;
    height: 100%;
    z-index: 30;
  }
  :host([has-content][overlay][open]) .pane-shell {
    box-shadow: 0 8px 16px rgba(0, 0, 0, 0.14);
  }
  :host([has-content]:not([overlay]):not([pane-display-mode="top"])[open]) .navigation-content {
    padding-inline-start: 320px;
  }
  :host([has-content]:not([overlay]):not([pane-display-mode="top"]):not([open])) .navigation-content {
    padding-inline-start: 48px;
  }
  :host([has-content][pane-display-mode="top"]) {
    height: 100%;
  }
  :host([has-content][pane-display-mode="top"]) .pane-shell {
    width: 100%;
    height: 48px;
    border-bottom: 1px solid var(--winui-card-stroke);
  }
  :host([has-content][pane-display-mode="top"]) .navigation-content {
    padding-top: 48px;
  }
`;
