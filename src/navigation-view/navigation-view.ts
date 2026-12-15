import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { onChildrenChange } from "../internal/children.js";
import "../icon/icon.js";
import { expand, popupEnter } from "../motion/motion.js";
import { iconMarkup } from "../internal/icons.js";

/*
 * The pane's own rules. They are injected as a <style> element rather than declared through
 * `static styles`: for this class Chromium adopts only the reset sheet (elementStyles stays at
 * one entry although `styles` holds two), so the pane kept the compact width when it opened.
 */
const paneStyles = `
  :host {
    display: block;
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
    height: 100%;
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
  /* The footer (Settings) is a fixed pane row in the source, not part of the scrolled list. */
  ::slotted(winui-navigation-item[footer]) {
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
  :host([pane-display-mode="top"]) ::slotted(winui-navigation-item[footer]) {
    margin-top: 0;
    margin-inline-start: auto;
  }
`;

/**
 * `winui-navigation-view`: the left navigation pane.
 *
 * The compact pane is 48px (`NavigationViewCompactPaneLength`) and an item is a 40x36 rounded
 * rectangle with a 2px vertical margin. Selection is a `SubtleFillColorSecondary` wash, the 3.5%
 * black WinUI 3 paints (#EAEAEA over Mica). Expanding a group opens the pane at
 * `OpenPaneLength` 320 and shows its children.
 */
/*
 * Registered by hand rather than with @customElement: the decorator defines the element while the
 * class is still being decorated, and an element that is already in the page is upgraded then.
 */
export class WinUINavigationView extends WinUIElement {
  static override styles = [resetStyles];

  @property({ reflect: true }) selected = "";
  @property({ type: Boolean, reflect: true }) open = false;

  protected override render() {
    return html`<style>
        ${paneStyles}
      </style>
      <nav part="pane" role="navigation"><slot></slot></nav>`;
  }

  protected override firstUpdated() {
    this.addEventListener("keydown", this.onPaneKeyDown);
    this.addEventListener("navigation-select", this.onSelect as EventListener);
    this.addEventListener("navigation-expand", this.onExpand as EventListener);
    this.addEventListener("item-expanded", () => this.syncSelection());
    onChildrenChange(this, () => {
      this.syncSelection();
      this.syncPane();
    });
  }

  /**
   * A compact pane cannot show children, so expanding a group asks for the pane first: the owner
   * opens it (SplitView's slide) and then expands the group.
   */
  private flyout: HTMLElement | null = null;
  private flyoutItem: WinUINavigationItem | null = null;

  /**
   * A closed compact pane cannot show children inline: NavigationViewItem::ShowHideChildren
   * reparents the repeater into ChildrenFlyout and shows it beside the item. The same happens
   * here, with the flyout surface and the right-edge entrance.
   */
  private onExpand = (event: Event) => {
    const item = event.target as WinUINavigationItem;
    if (!this.hasAttribute("open")) {
      this.toggleFlyout(item);
      return;
    }
    item.expanded = !item.expanded;
  };

  private toggleFlyout(item: WinUINavigationItem) {
    if (this.flyoutItem === item) {
      this.closeFlyout();
      return;
    }
    this.closeFlyout();
    const children = [
      ...item.querySelectorAll<HTMLElement>(':scope > winui-navigation-item[slot="children"]'),
    ];
    if (!children.length) return;

    const flyout = document.createElement("div");
    flyout.className = "winui-acrylic-inapp";
    flyout.style.boxShadow = "0 8px 16px rgba(0, 0, 0, 0.14)";
    flyout.dataset.navFlyout = "";
    Object.assign(flyout.style, {
      position: "fixed",
      zIndex: "60",
      display: "flex",
      flexDirection: "column",
      /* The flyout is content-sized: ChildrenFlyout has no width of its own and its
         FlyoutPresenter only adds 0,2 of padding. */
      width: "max-content",
      maxWidth: "320px",
      maxHeight: "70vh",
      overflow: "auto",
      padding: "2px 0",
      borderRadius: "8px",
      border: "1px solid var(--winui-surface-stroke-flyout)",
      color: "var(--winui-text-primary)",
    });
    for (const child of children) {
      const clone = child.cloneNode(true) as HTMLElement;
      clone.removeAttribute("slot");
      /* NavigationViewItem::ReparentRepeater propagates depth 0 into the flyout, so the pane's
         child indent and its full-width inline size are dropped there. */
      clone.removeAttribute("nested");
      clone.style.width = "";
      clone.setAttribute("pane-open", "");
      clone.setAttribute("flyout-child", "");
      if (clone.getAttribute("value") === this.selected) clone.setAttribute("selected", "");
      flyout.append(clone);
    }
    flyout.addEventListener("navigation-select", this.onFlyoutSelect);
    document.body.append(flyout);

    const rect = item.getBoundingClientRect();
    flyout.style.top = rect.top - 4 + "px";
    flyout.style.left = rect.right + "px";
    popupEnter(flyout, "flyout", "x");

    this.flyout = flyout;
    this.flyoutItem = item;
    item.expanded = true;
    setTimeout(() => {
      document.addEventListener("pointerdown", this.onFlyoutDismiss);
      document.addEventListener("keydown", this.onFlyoutKey);
    }, 0);
  }

  private closeFlyout() {
    if (!this.flyout) return;
    this.flyout.removeEventListener("navigation-select", this.onFlyoutSelect);
    this.flyout.remove();
    document.removeEventListener("pointerdown", this.onFlyoutDismiss);
    document.removeEventListener("keydown", this.onFlyoutKey);
    this.flyout = null;
    if (this.flyoutItem) this.flyoutItem.expanded = false;
    this.flyoutItem = null;
  }

  private onFlyoutSelect = (event: Event) => {
    const item = event.target as WinUINavigationItem;
    if (!item.value) return;
    this.selected = item.value;
    this.syncSelection();
    this.dispatchEvent(
      new CustomEvent("selection-change", { detail: item.value, bubbles: true, composed: true }),
    );
    this.closeFlyout();
  };

  private onFlyoutDismiss = (event: PointerEvent) => {
    if (!this.flyout) return;
    if (this.flyout.contains(event.target as Node)) return;
    if (this.flyoutItem?.contains(event.target as Node)) return;
    this.closeFlyout();
  };

  private onFlyoutKey = (event: KeyboardEvent) => {
    if (event.key === "Escape") this.closeFlyout();
  };

  private onSelect = (event: Event) => {
    const item = event.target as WinUINavigationItem;
    if (!item.value || item.disabled) return;
    this.closeFlyout();
    this.selected = item.value;
    this.syncSelection();
    this.dispatchEvent(
      new CustomEvent("selection-change", { detail: item.value, bubbles: true, composed: true }),
    );
  };

  static override get observedAttributes() {
    return ["open", "pane-display-mode"];
  }

  override attributeChangedCallback(name: string, from: string | null, to: string | null) {
    super.attributeChangedCallback(name, from, to);
    if (name === "open" || name === "pane-display-mode") this.syncPane();
  }

  protected override updated(changed: Map<PropertyKey, unknown>) {
    const previous = changed.get("selected") as string | undefined;
    this.syncSelection();
    this.syncPane();
    if (changed.has("selected") && previous !== undefined && previous !== this.selected) {
      this.animateIndicator(previous);
    }
  }

  /**
   * NavigationView.cpp: the outgoing indicator slides to the new item while the incoming one
   * starts at the old position, both over 600ms, with the position stepping at 0.333 and the
   * opacity easing over the remainder.
   */
  private animateIndicator(previous: string) {
    const items = [...this.querySelectorAll<WinUINavigationItem>("winui-navigation-item")];
    const previousItem = items.find((item) => item.value === previous);
    const selectedItem = items.find((item) => item.selected);
    if (!previousItem || !selectedItem) return;
    const from = this.indicatorHost(previousItem);
    const to = this.indicatorHost(selectedItem);
    if (from === to) return;
    // NavigationView::AnimateSelectionChanged aborts the old batch before measuring a new one.
    // Otherwise an outgoing item from that batch remains lit beside the new outgoing/incoming pair.
    for (const item of items) {
      const indicator = item.renderRoot.querySelector<HTMLElement>(".indicator");
      for (const animation of indicator?.getAnimations() ?? []) animation.cancel();
    }
    const fromIndicator = from.renderRoot.querySelector<HTMLElement>(".indicator");
    const toIndicator = to.renderRoot.querySelector<HTMLElement>(".indicator");
    if (!fromIndicator || !toIndicator) return;
    // TransformToVisual(paneContentGrid) measures the indicators, not item hosts: an expanded
    // group's host also contains its children and therefore has a different vertical centre.
    const offset =
      toIndicator.getBoundingClientRect().top - fromIndicator.getBoundingClientRect().top;
    from.slideIndicator(0, offset, true);
    to.slideIndicator(-offset, 0, false);
  }

  /**
   * NavigationView.cpp FindLowestLevelContainerToDisplaySelectionIndicator: a selected child
   * shows the indicator on its lowest collapsed ancestor, so a closed group still marks itself.
   */
  private indicatorHost(item: WinUINavigationItem): WinUINavigationItem {
    let current = item;
    let parent = current.parentElement?.closest<WinUINavigationItem>("winui-navigation-item");
    while (parent && !parent.expanded) {
      current = parent;
      parent = current.parentElement?.closest<WinUINavigationItem>("winui-navigation-item");
    }
    return current;
  }

  /** The pane's state lives on the view; items need it to lay out their label. */
  private syncPane() {
    const top = this.getAttribute("pane-display-mode") === "top";
    const open = this.hasAttribute("open");
    if (open) this.closeFlyout();
    for (const header of this.querySelectorAll("winui-navigation-header")) {
      header.toggleAttribute("pane-open", open);
    }
    for (const item of this.querySelectorAll("winui-navigation-item")) {
      // A child sits inside another item's children slot.
      const nested = item.parentElement?.closest("winui-navigation-item") != null;
      item.toggleAttribute("nested", nested);
      item.style.width = nested ? "100%" : "";
      item.toggleAttribute("top", top && !nested);
      item.toggleAttribute("pane-open", top ? nested : open);
      // The children's open animation leaves an inline display; the rail hides the slot by CSS,
      // so a group that stays expanded must not keep its rows in the 48px layout.
      const children = item.shadowRoot?.querySelector<HTMLElement>(".children");
      if (children) {
        for (const animation of children.getAnimations()) animation.cancel();
        children.style.display = "";
        children.style.height = "";
        children.style.overflow = "";
        children.style.opacity = "";
      }
    }
  }

  private paneItems(): WinUINavigationItem[] {
    return [...this.querySelectorAll<WinUINavigationItem>("winui-navigation-item")].filter(
      (item) => item.offsetParent !== null,
    );
  }

  private onPaneKeyDown = (event: KeyboardEvent) => {
    if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key))
      return;
    const current = (event.target as HTMLElement).closest("winui-navigation-item");
    if (!current) return;
    const items = this.paneItems();
    const index = items.indexOf(current as WinUINavigationItem);
    if (index < 0) return;
    const top = this.getAttribute("pane-display-mode") === "top";
    const forward = (top && event.key === "ArrowRight") || (!top && event.key === "ArrowDown");
    const backward = (top && event.key === "ArrowLeft") || (!top && event.key === "ArrowUp");
    let next = index;
    if (event.key === "Home") next = 0;
    else if (event.key === "End") next = items.length - 1;
    else if (forward) next = Math.min(items.length - 1, index + 1);
    else if (backward) next = Math.max(0, index - 1);
    else return;
    event.preventDefault();
    items[next].shadowRoot?.querySelector<HTMLButtonElement>("button")?.focus();
  };

  private syncSelection() {
    const items = [...this.querySelectorAll<WinUINavigationItem>("winui-navigation-item")];
    for (const item of items) item.toggleAttribute("selected", item.value === this.selected);
    for (const item of items) {
      item.toggleAttribute(
        "child-selected",
        [...item.querySelectorAll("winui-navigation-item")].some((child) =>
          child.hasAttribute("selected"),
        ),
      );
    }
    const visible = items.filter((item) => item.offsetParent !== null);
    const active = visible.find((item) => item.selected) ?? visible[0];
    for (const item of items) {
      const button = item.shadowRoot?.querySelector<HTMLButtonElement>("button");
      if (button) button.tabIndex = item === active ? 0 : -1;
    }
  }
}

if (!customElements.get("winui-navigation-view")) {
  customElements.define("winui-navigation-view", WinUINavigationView);
}

/**
 * `winui-navigation-item`: one entry in the pane. `icon` names a Fluent icon and the slot is the
 * label. `expandable` groups carry a chevron and a named children slot; they do not navigate.
 */
@customElement("winui-navigation-item")
export class WinUINavigationItem extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        position: relative;
        display: flex;
        justify-content: center;
      }
      button {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 40px;
        height: 36px;
        margin: 2px 4px;
        padding: 0;
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: var(--winui-text-primary);
        font-size: 16px;
        cursor: default;
        /* NavigationViewItem declares no BrushTransition, so the state fill switches at once. */
        -webkit-app-region: no-drag;
      }
      button:hover {
        background: var(--winui-subtle-fill-secondary);
      }
      button:active {
        background: var(--winui-subtle-fill-tertiary);
      }
      :host([selected]) button {
        background: var(--winui-subtle-fill-secondary);
      }
      /* NavigationViewSelectionIndicatorWidth/Height/Radius: 3, 16, 2. */
      .indicator {
        position: absolute;
        inset-inline-start: 4px;
        /* NavigationViewItemOnLeftMinHeight 36 + two 2px margins: centre in the 40px row,
           not in the host's expanded row-and-children height. */
        top: 12px;
        width: 3px;
        height: 16px;
        border-radius: 2px;
        background: var(--winui-accent);
        opacity: 0;
        pointer-events: none;
      }
      :host([selected]) .indicator,
      :host([child-selected]:not([expanded])) .indicator {
        opacity: 1;
      }
      :host([top]) .indicator {
        display: none;
      }
      :host([disabled]) button {
        color: var(--winui-text-disabled);
        pointer-events: none;
      }
      :host([pane-open]) {
        flex-direction: column;
        align-items: stretch;
      }
      :host([pane-open]) button {
        width: auto;
        justify-content: flex-start;
        gap: 0;
        padding: 0 14px 0 0;
      }
      /* IconColumn = TemplateSettings.SmallerIconWidth (CompactPaneLength 48 - 8); the
         content presenter then sits 4px later. The column is reserved for leaves too. */
      :host([pane-open]) .icon {
        display: flex;
        justify-content: center;
        width: 40px;
        flex: none;
      }
      /* The compact flyout is a menu, not a pane row: it does not reserve the icon column. */
      :host([pane-open][flyout-child]) .icon {
        width: 8px;
      }
      :host([pane-open]) .label {
        flex: 1;
        min-width: 0;
        margin-inline: 4px 8px;
      }
      /* NavigationViewItemExpandChevronMargin's -14 pulls the 40px chevron box to the edge. */
      :host([pane-open]) .chevron {
        margin-inline-end: -14px;
      }
      .label {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      :host([pane-open]) .label {
        position: static;
        width: auto;
        height: auto;
        overflow: hidden;
        clip-path: none;
        font-size: 14px;
        line-height: 20px;
        white-space: nowrap;
        text-overflow: ellipsis;
        /* A button centres its text by default; the label fills the row, so without this the
           words sit in the middle of that box instead of at its start. */
        text-align: start;
      }
      /*
       * NavigationViewItem's ExpandCollapseChevron: right aligned, 8px glyph in a 40px hit area
       * (NavigationViewItemExpandedGlyphFontSize). WinUI animates it with an AnimatedIcon whose
       * timing lives in the Lottie asset; the glyph flips on the framework's fast control
       * duration and standard curve, which is the timing this control uses everywhere else.
       */
      .chevron {
        display: none;
        justify-content: center;
        width: 40px;
        margin-inline-start: auto;
        font-size: 12px;
        transition: transform var(--winui-duration-fast) var(--winui-ease-standard);
      }
      :host([pane-open][expandable]) .chevron {
        display: inline-flex;
      }
      :host([expanded]) .chevron {
        transform: rotate(180deg);
      }
      /*
       * Expanding shows the children at once: NavigationViewItem::ShowHideChildren() only sets
       * the repeater's Visibility, so there is no height animation to port.
       */
      .children {
        display: none;
      }
      :host([expanded][pane-open]) .children {
        display: block;
      }
      /* Depth * NavigationViewItemBase::c_itemIndentation (31) indents the content grid. */
      :host([pane-open][nested]) button {
        padding-inline-start: 31px;
      }

      /*
       * Top mode: a row of 48px items (NavigationViewTopPaneHeight) with 12px inner margins
       * (TopNavigationViewItemInnerHeaderMargin). The selected item keeps an accent rule along
       * its bottom edge; a group drops its children into a flyout under the strip.
       */
      :host([top]) {
        flex-direction: row;
        align-items: stretch;
        justify-content: flex-start;
      }
      :host([top]) button {
        width: auto;
        height: 48px;
        margin: 0;
        padding: 0 12px;
        gap: 8px;
      }
      :host([top]) .label {
        position: static;
        width: auto;
        height: auto;
        overflow: hidden;
        clip-path: none;
        font-size: 14px;
        line-height: 20px;
        white-space: nowrap;
        text-align: start;
      }
      :host([top]) .chevron {
        display: inline-flex;
      }
      :host([top]) .children {
        display: none;
        position: absolute;
        top: 48px;
        inset-inline-start: 4px;
        z-index: 30;
        min-width: 240px;
        padding: 4px;
        border: 1px solid var(--winui-surface-stroke-flyout);
        border-radius: 8px;
        background: var(--winui-card-fill);
        box-shadow: 0 8px 16px rgba(0, 0, 0, 0.14);
      }
      :host([top][expanded]) .children {
        display: block;
      }
      :host([top]) ::slotted(winui-navigation-item) {
        width: 100%;
      }
      :host([top][selected]) button {
        background: var(--winui-subtle-fill-secondary);
      }
      :host([top][selected])::after {
        content: "";
        position: absolute;
        inset-inline-start: 12px;
        inset-inline-end: 12px;
        bottom: 0;
        height: 3px;
        background: var(--winui-accent);
      }
    `,
  ];

  @property() value = "";
  @property() icon = "";
  /** Base URL of a generated Segoe set; when set, the icon comes from there. */
  @property({ attribute: "icon-set" }) iconSet = "";
  /** A raw SVG for glyphs the Fluent set does not carry (the gallery's Segoe icons). */
  @property({ attribute: "icon-svg" }) iconSvg = "";
  @property({ type: Boolean, reflect: true }) expandable = false;
  @property({ type: Boolean, reflect: true }) expanded = false;
  @property({ type: Boolean, reflect: true }) selected = false;

  /**
   * NavigationView.cpp PlayIndicatorAnimations: 600ms. The offset steps to the other item at
   * 0.333 with a single-frame step, while Scale.Y stretches to travel/16 + 1 through
   * cubic-bezier(0.9,0.1,1,0.2) and relaxes on cubic-bezier(0.1,0.9,0.2,1). CenterPoint.Y
   * switches at the end of a 200ms step, and an outgoing bar fades after 0.333 on the second
   * curve. CSS has separate translate/scale properties, so the two curves stay independent.
   */
  slideIndicator(from: number, to: number, outgoing: boolean) {
    const indicator = this.renderRoot.querySelector<HTMLElement>(".indicator");
    if (!indicator) return;
    // NavigationView::OnAnimationComplete clears the previous batch when the target changes;
    // without that, a quick second selection leaves the old batch running beside the new one.
    for (const animation of indicator.getAnimations()) animation.cancel();
    const dimension = indicator.getBoundingClientRect().height || 16;
    const down = from < to;
    const scaleMid = Math.abs(to - from) / dimension + 1;
    const originStart = down ? 0 : dimension;
    const originEnd = down ? dimension : 0;
    const running: Animation[] = [
      indicator.animate(
        [
          { translate: `0 ${from}px` },
          { translate: `0 ${to}px`, offset: 0.333, easing: "steps(1, end)" },
          { translate: `0 ${to}px` },
        ],
        { duration: 600, fill: "both" },
      ),
      indicator.animate(
        [
          { scale: "1 1", offset: 0, easing: "cubic-bezier(0.9, 0.1, 1, 0.2)" },
          { scale: `1 ${scaleMid}`, offset: 0.333, easing: "cubic-bezier(0.1, 0.9, 0.2, 1)" },
          { scale: "1 1", offset: 1 },
        ],
        { duration: 600, fill: "both" },
      ),
      indicator.animate(
        [
          { transformOrigin: `50% ${originStart}px` },
          { transformOrigin: `50% ${originEnd}px`, easing: "steps(1, end)" },
        ],
        { duration: 200, fill: "both" },
      ),
    ];
    if (outgoing) {
      running.push(
        indicator.animate(
          [
            { opacity: 1, offset: 0 },
            { opacity: 1, offset: 0.333, easing: "steps(1, end)" },
            { opacity: 0, easing: "cubic-bezier(0.1, 0.9, 0.2, 1)" },
          ],
          { duration: 600, fill: "both" },
        ),
      );
    }
    const clear = () => running.forEach((animation) => animation.cancel());
    running[0].finished.then(clear).catch(clear);
  }

  @property({ type: Boolean, reflect: true }) disabled = false;

  /**
   * Expanded children animate over Expander's 333ms open / 167ms close. The XAML only swaps
   * Visibility, but a tree that appears in one frame reads as broken; the chevron already has
   * its own 167ms rotation.
   */
  private initialized = false;

  protected override updated(changed: Map<PropertyKey, unknown>) {
    if (!changed.has("expanded")) return;
    if (!this.initialized) {
      this.initialized = true;
      return;
    }
    if (!this.hasAttribute("pane-open") || !this.expandable) return;
    const children = this.renderRoot.querySelector<HTMLElement>(".children");
    if (children) expand(children, this.expanded);
  }

  protected override render() {
    return html`
      <span class="indicator" part="indicator" aria-hidden="true"></span>
      <button
        type="button"
        part="item"
        aria-expanded=${this.expandable ? String(this.expanded) : null}
        @click=${this.onClick}
      >
        <span class="icon" aria-hidden="true"
          >${
            this.iconSet
              ? html`<winui-icon name=${this.icon} set=${this.iconSet} size="16"></winui-icon>`
              : unsafeSVG(this.iconSvg ? this.iconSvg : iconMarkup(this.icon))
          }</span
        >
        <span class="label"><slot></slot></span>
        ${
          this.expandable
            ? html`<span class="chevron icon" aria-hidden="true"
                >${unsafeSVG(iconMarkup("ChevronDown"))}</span
              >`
            : null
        }
      </button>
      <div class="children" part="children"><slot name="children"></slot></div>
    `;
  }

  /**
   * A group with children does not navigate: WinUI sets SelectsOnInvoked="False" on it and
   * expands instead, opening the pane first when it is compact.
   */
  private onClick() {
    if (this.expandable) {
      this.dispatchEvent(new CustomEvent("navigation-expand", { bubbles: true, composed: true }));
      return;
    }
    this.dispatchEvent(new CustomEvent("navigation-select", { bubbles: true, composed: true }));
  }
}

/**
 * `winui-navigation-header`: the group label WinUI shows above a section of items.
 *
 * NavigationView.xaml gives it a 40px row with `NavigationViewItemInnerHeaderMargin` 16,0, a
 * 14px SemiBold label in the secondary colour, and collapses the row to 0 in the compact pane.
 * Opening fades the text in over 100ms after a 100ms delay on cubic-bezier(0,0.35,0.15,1);
 * closing fades it out over 100ms and hides it.
 */
@customElement("winui-navigation-header")
export class WinUINavigationHeader extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
      }
      .inner {
        height: 0;
        overflow: hidden;
        margin: 0 16px;
      }
      :host([pane-open]) .inner {
        height: 40px;
      }
      .text {
        display: block;
        margin: -1px 0;
        font-size: 14px;
        line-height: 20px;
        font-weight: 600;
        color: var(--winui-text-secondary);
        white-space: nowrap;
        opacity: 0;
        transition: opacity 100ms cubic-bezier(0, 0.35, 0.15, 1);
      }
      :host([pane-open]) .text {
        opacity: 1;
        transition-delay: 100ms;
      }
    `,
  ];

  protected override render() {
    return html`<div class="inner">
      <span class="text"><slot></slot></span>
    </div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-navigation-view": WinUINavigationView;
    "winui-navigation-item": WinUINavigationItem;
    "winui-navigation-header": WinUINavigationHeader;
  }
}
