import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { expand } from "../motion/motion.js";
import { iconMarkup } from "../internal/icons.js";
import "../icon/icon.js";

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
      /* The bar moves to the group while the children are hidden: the framework descends on
         IsRepeaterVisible (NavigationView.cpp:6055-6060), and the repeater shows only under
         [expanded][pane-open] — a group left expanded by an earlier pane session must still
         carry the bar in the rail, where pane-open is false. */
      :host([selected]) .indicator,
      :host([child-selected]:not([expanded][pane-open])) .indicator {
        opacity: 1;
      }
      /* WinUI's HighContrast dictionary keeps the selection pill visible
         (NavigationViewSelectionIndicatorForeground -> SystemColorHighlightTextColor,
         NavigationView_themeresources.xaml:180). Without this the browser flattens the
         accent to Canvas and the white pill vanishes on the white selected row. */
      @media (forced-colors: active) {
        :host([selected]) .indicator,
        :host([child-selected]:not([expanded][pane-open])) .indicator {
          forced-color-adjust: none;
          background: Highlight;
        }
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
        /* The real top pane overflow is a Flyout whose presenter template binds Background
           through (NavigationView.xaml:241-263), so it carries FlyoutPresenterBackground =
           AcrylicInAppFillColorDefaultBrush (FlyoutPresenter_themeresources.xaml:5,15). */
        background: color-mix(
          in srgb,
          var(--winui-acrylic-inapp-tint) calc(var(--winui-acrylic-inapp-luminosity) * 100%),
          transparent
        );
        -webkit-backdrop-filter: blur(var(--winui-acrylic-blur)) saturate(1.1);
        backdrop-filter: blur(var(--winui-acrylic-blur)) saturate(1.1);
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
  /** Rich icon content such as AnimatedIcon, placed in the template's Icon column. */
  @property({ attribute: false }) iconContent: HTMLElement | null = null;
  /** Base URL of a generated Segoe set; when set, the icon comes from there. */
  @property({ attribute: "icon-set" }) iconSet = "";
  /** A raw SVG for glyphs the Fluent set does not carry (the gallery's Segoe icons). */
  @property({ attribute: "icon-svg" }) iconSvg = "";
  @property({ type: Boolean, reflect: true }) expandable = false;
  @property({ type: Boolean, reflect: true }) expanded = false;
  @property({ type: Boolean, reflect: true }) selected = false;

  /**
   * NavigationView.cpp PlayIndicatorAnimations: 600ms. The offset holds, then steps to the
   * other item at 0.333 with a single-frame step, while Scale.Y stretches to travel/16 + 1
   * through cubic-bezier(0.9,0.1,1,0.2) and relaxes on cubic-bezier(0.1,0.9,0.2,1).
   * CenterPoint.Y switches at the end of a 200ms step, and an outgoing bar fades after 0.333
   * on the second curve. CSS has separate translate/scale properties, so the two curves stay
   * independent.
   *
   * A keyframe's easing in the Web Animations eases the segment LEAVING it, while the C++
   * InsertKeyFrame easings land on the segment ARRIVING at the keyframe — so the step belongs
   * on the first keyframe and the fade curve on the 0.333 one. With the curves on the C++'s
   * keyframes instead, the offset slides linearly for 200ms and the fade jumps at 600ms: two
   * stretched bars travel together instead of one leaping.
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
          { translate: `0 ${from}px`, easing: "steps(1, end)" },
          { translate: `0 ${to}px`, offset: 0.333 },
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
          { transformOrigin: `50% ${originStart}px`, easing: "steps(1, end)" },
          { transformOrigin: `50% ${originEnd}px`, offset: 1 },
        ],
        { duration: 200, fill: "both" },
      ),
    ];
    if (outgoing) {
      running.push(
        indicator.animate(
          [
            { opacity: 1, offset: 0 },
            { opacity: 1, offset: 0.333, easing: "cubic-bezier(0.1, 0.9, 0.2, 1)" },
            { opacity: 0, offset: 1 },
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
            this.iconContent
              ? this.iconContent
              : this.iconSet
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

/** NavigationViewItemSeparator: 1px divider with NavigationViewItemSeparatorMargin 0,3,0,4. */
@customElement("winui-navigation-item-separator")
export class WinUINavigationItemSeparator extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
      }
      .line {
        height: 1px;
        margin: 0 3px 0 4px;
        background: var(--winui-divider);
      }
      :host([top]) .line {
        width: 1px;
        height: 24px;
        margin: 3px 0 4px;
      }
    `,
  ];

  protected override render() {
    return html`<div class="line" role="separator" aria-hidden="true"></div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-navigation-item": WinUINavigationItem;
    "winui-navigation-header": WinUINavigationHeader;
    "winui-navigation-item-separator": WinUINavigationItemSeparator;
  }
}
