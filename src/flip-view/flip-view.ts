import { css, html, type PropertyValues } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property, state } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { onChildrenChange } from "../internal/children.js";
import { iconMarkup } from "../internal/icons.js";

/**
 * `winui-flip-view`: one page at a time with previous and next buttons.
 *
 * FlipView_themeresources.xaml:300-301 lays the horizontal buttons out 16x38 with a 1px
 * margin flush against the left and right edges, and :74-75 set the arrow at
 * `FlipViewButtonFontSize` 8 with the pressed state scaling it by 0.875. The pressed
 * state only touches the arrow (FlipView_themeresources.xaml:133-140), and the button
 * keeps the same acrylic fill while the arrow changes colour (:7-12).
 *
 * FlipView_Partial.cpp:1251-1278 collapses the previous button on the first page and the
 * next button on the last page, so the control never wraps. FlipViewItem_Partial.cpp:153-232
 * routes the navigation keys to a clamped selection change: Left/Right step, Home/End jump
 * to the ends and PageUp/PageDown move one page.
 */
@customElement("winui-flip-view")
export class WinUIFlipView extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        position: relative;
        display: block;
      }
      .nav {
        position: absolute;
        top: 50%;
        display: grid;
        place-items: center;
        width: 16px;
        height: 38px;
        /* Margin="1" in the template; the -19px top margin centres the 38px box. */
        margin: 1px;
        margin-top: -19px;
        padding: 0;
        border: 0;
        border-radius: 4px;
        /* FlipViewNextPreviousButtonBackground is AcrylicInAppFillColorDefaultBrush; without
           the acrylic recipe on a 16px strip this library uses the subtle fill instead. */
        background: var(--winui-subtle-fill-secondary);
        color: var(--winui-control-strong-fill);
        font-size: 8px;
        cursor: default;
      }
      .nav:hover {
        color: var(--winui-text-secondary);
      }
      /* Only the arrow is scaled while pressed. */
      .nav:active .icon {
        transform: scale(0.875);
      }
      .nav[hidden] {
        display: none;
      }
      .panel {
        display: flex;
      }
      :host([items-panel="vertical" i]) .panel {
        flex-direction: column;
      }
      .previous {
        inset-inline-start: 0;
      }
      .next {
        inset-inline-end: 0;
      }
      :host([hidden]) {
        display: none;
      }
    `,
  ];

  @property({ type: Number }) selected = 0;
  @property({ attribute: false }) items: unknown[] = [];
  @property({ attribute: "item-template" }) itemTemplate: string | ((data: unknown) => unknown) =
    "";
  @property({ attribute: "items-panel", reflect: true }) itemsPanel = "horizontal";
  @property({ attribute: "automation-control-type" }) automationControlType = "";
  @property({ attribute: "localized-control-type" }) localizedControlType = "";
  @state() private pages: HTMLElement[] = [];

  protected override render() {
    /* FlipView_Partial.cpp:1236-1244: a single item counts as both ends. */
    const single = this.pages.length <= 1;
    const atStart = single || this.selected <= 0;
    const atEnd = single || this.selected >= this.pages.length - 1;
    return html`
      <button
        class="nav previous flip"
        part="previous"
        aria-label="Previous page"
        ?hidden=${atStart}
        @click=${() => this.step(-1)}
      >
        <span class="icon">${unsafeSVG(iconMarkup("ChevronLeft"))}</span>
      </button>
      <div class="panel">
        <slot></slot>
        ${this.items.map(
          (data) =>
            html`<winui-flip-view-item>
              ${typeof this.itemTemplate === "function" ? this.itemTemplate(data) : String(data)}
            </winui-flip-view-item>`,
        )}
      </div>
      <button
        class="nav next flip"
        part="next"
        aria-label="Next page"
        ?hidden=${atEnd}
        @click=${() => this.step(1)}
      >
        <span class="icon">${unsafeSVG(iconMarkup("ChevronRight"))}</span>
      </button>
    `;
  }

  protected override firstUpdated() {
    this.readPages();
    this.syncAutomation();
    onChildrenChange(this, () => this.readPages());
    /* FlipViewItem is the tab stop in WinUI; the page elements carry no focusable part. */
    if (!this.hasAttribute("tabindex")) this.tabIndex = 0;
    this.addEventListener("keydown", this.onKeyDown);
  }

  protected override updated(changed: PropertyValues) {
    if (changed.has("selected") || changed.has("items")) this.readPages();
    this.syncAutomation();
  }

  private syncAutomation() {
    this.setAttribute(
      "role",
      this.automationControlType.toLowerCase() === "list" ? "list" : "group",
    );
    if (this.localizedControlType) {
      this.setAttribute("aria-roledescription", this.localizedControlType);
    } else {
      this.removeAttribute("aria-roledescription");
    }
  }

  private readPages() {
    this.pages = [
      ...this.querySelectorAll<HTMLElement>("winui-flip-view-item"),
      ...this.renderRoot.querySelectorAll<HTMLElement>("winui-flip-view-item"),
    ];
    this.syncPages();
  }

  private syncPages() {
    this.pages.forEach((page, index) => {
      page.hidden = index !== this.selected;
    });
  }

  private step(delta: number) {
    this.select(this.selected + delta);
  }

  private select(index: number) {
    const count = this.pages.length;
    if (!count) return;
    const next = Math.min(count - 1, Math.max(0, index));
    if (next === this.selected) return;
    this.selected = next;
    this.syncPages();
    this.dispatchEvent(
      new CustomEvent("selection-change", { detail: next, bubbles: true, composed: true }),
    );
  }

  /* FlipViewItem_Partial.cpp:153-232 with Selector::HandleNavigationKey at Selector_Partial.cpp:3768-3771. */
  private onKeyDown = (event: KeyboardEvent) => {
    let next: number;
    switch (event.key) {
      case "ArrowLeft":
      case "PageUp":
        next = this.selected - 1;
        break;
      case "ArrowRight":
      case "PageDown":
        next = this.selected + 1;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = this.pages.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    this.select(next);
  };
}

/** One page. */
@customElement("winui-flip-view-item")
export class WinUIFlipViewItem extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
      }
      :host([hidden]) {
        display: none;
      }
    `,
  ];

  protected override render() {
    return html`<slot></slot>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-flip-view": WinUIFlipView;
    "winui-flip-view-item": WinUIFlipViewItem;
  }
}
