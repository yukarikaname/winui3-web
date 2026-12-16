import { html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { onChildrenChange } from "../internal/children.js";
import { popupEnter } from "../motion/motion.js";
import { iconMarkup } from "../internal/icons.js";
import { paneStyles } from "./pane-styles.js";
import { WinUINavigationItem } from "./navigation-item.js";
export { WinUINavigationItem, WinUINavigationHeader } from "./navigation-item.js";

const booleanAttribute = {
  fromAttribute: (value: string | null) => value !== null && value !== "false",
};

/**
 * `winui-navigation-view`: the left navigation pane.
 *
 * The compact pane is 48px (`NavigationViewCompactPaneLength`) and an item is a 40x36 rounded
 * rectangle with a 2px vertical margin. Selection is a `SubtleFillColorSecondary` wash, the 3.5%
 * black WinUI 3 paints (#EAEAEA over Mica). Expanding a group opens the pane at
 * `OpenPaneLength` 320 and shows its children.
 */
export class WinUINavigationView extends WinUIElement {
  static override styles = [resetStyles];

  @property({ reflect: true }) selected = "";
  private _open = true;
  private adapting = false;
  private forceClosed = false;
  private displayMode: "expanded" | "compact" | "minimal" = "minimal";
  private displayInitialized = false;
  /** NavigationView.properties.cpp: IsPaneOpen defaults to true. */
  @property({ type: Boolean, reflect: true })
  get open() {
    return this._open;
  }
  set open(value: boolean) {
    const previous = this._open;
    this._open = value;
    if (!this.adapting) this.forceClosed = !value;
    this.requestUpdate("open", previous);
  }
  /** PaneTitleTextBlock, using NavigationViewItemHeaderTextStyle. */
  @property({ attribute: "pane-title" }) paneTitle = "";
  @property({ attribute: false }) autoSuggestBox: HTMLElement | null = null;
  /** NavigationView.properties.cpp: CompactModeThresholdWidth defaults to 641. */
  @property({ type: Number, attribute: "compact-mode-threshold-width" })
  compactModeThresholdWidth = 641;
  @property({ type: Number, attribute: "expanded-mode-threshold-width" })
  expandedModeThresholdWidth = 1008;
  @property({ attribute: false })
  get footerMenuItems(): HTMLElement[] {
    return [...this.children].filter(
      (item): item is HTMLElement =>
        item.tagName === "WINUI-NAVIGATION-ITEM" &&
        item.getAttribute("slot") === "footer" &&
        !item.hasAttribute("data-settings"),
    );
  }
  set footerMenuItems(items: HTMLElement[]) {
    for (const item of this.footerMenuItems) item.remove();
    for (const item of items) {
      item.setAttribute("slot", "footer");
      this.append(item);
    }
    this.syncSelection();
  }
  @property({ attribute: "is-back-button-visible", reflect: true })
  isBackButtonVisible: "collapsed" | "visible" | "auto" = "auto";
  @property({ type: Boolean, attribute: "is-settings-visible", converter: booleanAttribute })
  isSettingsVisible = true;
  @property({ attribute: false }) menuItemTemplateSelector:
    ((data: unknown) => (data: unknown) => unknown) | null = null;
  @property({ attribute: false })
  get menuItems(): HTMLElement[] {
    return [...this.children].filter(
      (item): item is HTMLElement =>
        !item.hasAttribute("slot") &&
        !item.hasAttribute("footer") &&
        item.tagName === "WINUI-NAVIGATION-ITEM",
    );
  }
  set menuItems(items: HTMLElement[]) {
    for (const item of this.menuItems) item.remove();
    this.append(...items);
    this.syncSelection();
    this.syncPane();
  }
  @property({ attribute: false }) paneCustomContent: HTMLElement | null = null;
  @property({ attribute: false }) paneFooter: HTMLElement | null = null;
  @property({ attribute: "pane-display-mode", reflect: true }) paneDisplayMode = "auto";
  @property({ attribute: "selection-follows-focus", reflect: true })
  selectionFollowsFocus: "disabled" | "enabled" = "disabled";
  private templates = new WeakMap<HTMLElement, (data: unknown) => unknown>();

  protected override render() {
    return html`<style>
        ${paneStyles}
      </style>
      ${
        this.isBackButtonVisible === "visible"
          ? html`<button class="back icon flip" part="back" aria-label="Back" @click=${this.onBack}>
              ${unsafeSVG(iconMarkup("ChevronLeft"))}
            </button>`
          : null
      }
      ${this.paneTitle ? html`<div class="pane-title" part="pane-title">${this.paneTitle}</div>` : null}
      <div class="auto-suggest" part="auto-suggest">
        ${this.autoSuggestBox}<slot name="auto-suggest"></slot>
      </div>
      <div class="pane-custom-content" part="pane-custom-content">
        ${this.paneCustomContent}<slot name="pane-custom-content"></slot>
      </div>
      <nav part="pane" role="navigation"><slot></slot><slot name="footer"></slot></nav>
      <div class="pane-footer" part="pane-footer">
        ${this.paneFooter}<slot name="pane-footer"></slot>
      </div>`;
  }

  protected override firstUpdated() {
    this.addEventListener("keydown", this.onPaneKeyDown);
    this.addEventListener("navigation-select", this.onSelect as EventListener);
    this.addEventListener("navigation-expand", this.onExpand as EventListener);
    this.addEventListener("item-expanded", () => this.syncSelection());
    onChildrenChange(this, () => {
      this.syncSettings();
      this.syncSelection();
      this.syncPane();
    });
    window.addEventListener("resize", this.onResize);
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

  private onBack = () => {
    this.dispatchEvent(new CustomEvent("back", { bubbles: true, composed: true }));
  };

  private onResize = () => {
    if ((this.paneDisplayMode || "auto").toLowerCase() !== "auto") return;
    this.updateDisplayMode();
    this.syncPane();
  };

  override disconnectedCallback() {
    window.removeEventListener("resize", this.onResize);
    this.closeFlyout();
    super.disconnectedCallback();
  }

  private selectValue(item: WinUINavigationItem) {
    if (!item.value || item.disabled) return;
    this.closeFlyout();
    this.selected = item.value;
    this.syncSelection();
    this.dispatchEvent(
      new CustomEvent("selection-change", { detail: item.value, bubbles: true, composed: true }),
    );
  }

  private onSelect = (event: Event) => {
    this.selectValue(event.target as WinUINavigationItem);
  };

  protected override willUpdate(changed: Map<PropertyKey, unknown>) {
    if (
      changed.has("paneDisplayMode") ||
      changed.has("expandedModeThresholdWidth") ||
      changed.has("compactModeThresholdWidth")
    ) {
      if (this.displayInitialized) this.forceClosed = false;
      this.updateDisplayMode(changed.get("paneDisplayMode") as string | undefined);
      this.displayInitialized = true;
    }
  }

  protected override updated(changed: Map<PropertyKey, unknown>) {
    const previous = changed.get("selected") as string | undefined;
    this.syncSettings();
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

  /** NavigationView.cpp UpdateAdaptiveLayout: display mode, not every render, drives IsPaneOpen. */
  private updateDisplayMode(previousPaneMode?: string) {
    const mode = (this.paneDisplayMode || "auto").toLowerCase();
    const previous = this.displayMode;
    const next =
      mode === "left" || (mode === "auto" && window.innerWidth >= this.expandedModeThresholdWidth)
        ? "expanded"
        : mode === "leftminimal" ||
            mode === "top" ||
            (mode === "auto" && window.innerWidth < this.compactModeThresholdWidth)
          ? "minimal"
          : "compact";
    this.displayMode = next;
    this.toggleAttribute("minimal", next === "minimal" && mode !== "top");
    this.toggleAttribute("overlay", next !== "expanded" && mode !== "top");
    if (next === "minimal") this.setAdaptiveOpen(false);
    else if (next === "expanded" && !this.forceClosed && (previous !== next || mode === "left"))
      this.setAdaptiveOpen(true);
    else if (next === "compact" && previous === "expanded") this.setAdaptiveOpen(false);
    if (mode === "leftminimal") this.setAdaptiveOpen(false);
    if (previousPaneMode?.toLowerCase() === "leftminimal" && mode === "left")
      this.setAdaptiveOpen(true);
  }

  private setAdaptiveOpen(value: boolean) {
    this.adapting = true;
    this.open = value;
    this.adapting = false;
  }

  /** The pane's state lives on the view; items need it to lay out their label. */
  private syncPane() {
    const mode = (this.paneDisplayMode || "auto").toLowerCase();
    this.toggleAttribute("open", this.open);
    const top = mode === "top";
    const open = this.open;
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
    const current = event
      .composedPath()
      .find((node): node is WinUINavigationItem => node instanceof WinUINavigationItem);
    if (!current) return;
    const items = this.paneItems();
    const index = items.indexOf(current as WinUINavigationItem);
    if (index < 0) return;
    const top = (this.paneDisplayMode || "auto").toLowerCase() === "top";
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
    if (this.selectionFollowsFocus === "enabled") this.selectValue(items[next]);
  };

  private syncSettings() {
    const items = [...this.querySelectorAll<WinUINavigationItem>("winui-navigation-item")];
    const custom = items.find(
      (item) => item.value === "settings" && !item.hasAttribute("data-settings"),
    );
    const generated = items.find((item) => item.hasAttribute("data-settings"));
    if (custom) {
      generated?.remove();
      custom.hidden = !this.isSettingsVisible;
      return;
    }
    if (!this.isSettingsVisible) {
      generated?.remove();
      return;
    }
    if (generated) return;
    const settings = document.createElement("winui-navigation-item");
    settings.setAttribute("value", "settings");
    settings.icon = "Setting";
    settings.textContent = "Settings";
    settings.setAttribute("footer", "");
    settings.setAttribute("slot", "footer");
    settings.dataset.settings = "";
    this.append(settings);
  }

  private applyTemplate(item: WinUINavigationItem) {
    if (!this.menuItemTemplateSelector) return;
    const label = item.shadowRoot?.querySelector<HTMLElement>(".label");
    if (!label || this.templates.get(label) === this.menuItemTemplateSelector) return;
    const data = item.value || item.textContent?.trim() || "";
    const content = this.menuItemTemplateSelector(data)(data);
    label.textContent = "";
    this.templates.set(label, this.menuItemTemplateSelector);
    if (content instanceof Node) label.append(content);
    else label.textContent = String(content ?? "");
  }

  private syncSelection() {
    const items = [...this.querySelectorAll<WinUINavigationItem>("winui-navigation-item")];
    for (const item of items) {
      this.applyTemplate(item);
      item.toggleAttribute("selected", item.value === this.selected);
    }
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

declare global {
  interface HTMLElementTagNameMap {
    "winui-navigation-view": WinUINavigationView;
  }
}
