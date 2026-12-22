import { css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { onChildrenChange } from "../internal/children.js";
import { iconMarkup } from "../internal/icons.js";
import { popupEnter } from "../motion/motion.js";
// The overflow presenter is a winui-command-bar-flyout; importing it here keeps the element
// registered for consumers that pull in the bar alone.
import "./../command-bar-flyout/command-bar-flyout.js";

/**
 * `winui-command-bar`: primary commands, with secondary commands behind the ellipsis.
 *
 * CommandBar_themeresources.xaml: AppBarThemeCompactHeight 48, AppBarThemeMinHeight 64,
 * MoreButton's E712 at 20px, and CommandBarOverflowPresenterBackground acrylic. IsOpen puts
 * SecondaryCommands inline; otherwise the MoreButton opens the overflow presenter.
 * DefaultLabelPosition=Right uses AppBarButton's LabelOnRight style instead of icon above label.
 */
@customElement("winui-command-bar")
export class WinUICommandBar extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        min-height: 48px;
        background: transparent;
      }
      .bar {
        position: relative;
        display: flex;
        align-items: center;
        min-height: 48px;
      }
      /* The primary commands sit in a right-aligned block beside the MoreButton
         (PrimaryItemsControl HorizontalAlignment=Right, CommandBar_themeresources.xaml:821),
         laid out by a spacing-less horizontal StackPanel (:823-825) — the 2px pill insets of
         adjacent buttons form the visual gap. With no ellipsis the MoreButton column still
         holds its 6px minimum (AppBarMoreButtonColumnMinWidth, :74). */
      .commands {
        display: flex;
        align-items: center;
        margin-inline-start: auto;
        margin-inline-end: 0;
      }
      .bar.no-more .commands {
        margin-inline-end: 6px;
      }
      .secondary-inline {
        display: flex;
        align-items: center;
      }
      /* The ellipsis is 48 wide (AppBarExpandButtonThemeWidth, generic.xaml:23) over a 48-tall
         bar (MinHeight=AppBarThemeCompactHeight, CommandBar_themeresources.xaml:833). The
         template's Padding setter (CommandBarMoreButtonMargin) is dead code — the EllipsisButton
         template binds no Padding — so the box is plain. */
      .more {
        position: relative;
        display: grid;
        place-items: center;
        width: 48px;
        height: 48px;
        padding: 0;
        border: 0;
        background: transparent;
        color: inherit;
        font-size: 20px;
        cursor: default;
      }
      /* Hover and press paint on the ContentPresenter, inset by
         AppBarEllipsisButtonInnerBorderMargin 2,6,6,6 (CommandBar_themeresources.xaml:73),
         radius ControlCornerRadius (:963), with no transition — the states swap the background
         with discrete keyframes (:971-977). */
      .more::before {
        content: "";
        position: absolute;
        inset: 6px 6px 6px 2px;
        border-radius: 4px;
      }
      .more:hover::before {
        background: var(--winui-subtle-fill-secondary);
      }
      .more:active::before {
        background: var(--winui-subtle-fill-tertiary);
      }
      .overflow {
        position: absolute;
        top: calc(100% + 4px);
        inset-inline-end: 0;
        min-width: 160px;
        /* CommandBarOverflowMaxWidth caps the presenter (CommandBar_themeresources.xaml:7,
           bound at :896). The touch-only 240px floor (:6) hangs on an input-type switch the
           port does not have, so the mouse default stands. */
        max-width: 480px;
      }
    `,
  ];

  @property({ attribute: false })
  get primaryCommands(): HTMLElement[] {
    return [...this.children].filter((item): item is HTMLElement => !item.getAttribute("slot"));
  }
  set primaryCommands(items: HTMLElement[]) {
    this.replaceCommands(items, false);
  }

  @property({ attribute: false })
  get secondaryCommands(): HTMLElement[] {
    return [...this.querySelectorAll<HTMLElement>(':scope > [slot="secondary"]')];
  }
  set secondaryCommands(items: HTMLElement[]) {
    this.replaceCommands(items, true);
  }

  private replaceCommands(items: HTMLElement[], secondary: boolean) {
    if (secondary) this.moreOpen = false;
    const existing = secondary ? this.secondaryCommands : this.primaryCommands;
    for (const item of existing) item.remove();
    for (const item of items) {
      if (secondary) item.setAttribute("slot", "secondary");
      else item.removeAttribute("slot");
      this.append(item);
    }
    this.syncCommands();
    this.requestUpdate();
  }

  /** CommandBarDefaultLabelPosition: Bottom (icon above label) or Right (label beside icon). */
  @property({ attribute: "default-label-position" }) defaultLabelPosition = "bottom";
  /** IsOpen: secondary commands are inline instead of behind the overflow button. */
  @property({ type: Boolean, attribute: "is-open", reflect: true }) isOpen = false;
  @state() private moreOpen = false;
  @state() private hasSecondary = false;

  protected override render() {
    const showMore = this.hasSecondary && !this.isOpen;
    return html`
      <div class="bar ${showMore ? "" : "no-more"}" part="bar" role="toolbar">
        <div class="commands">
          <slot></slot>
          ${this.isOpen ? html`<div class="secondary-inline"><slot name="secondary"></slot></div>` : null}
        </div>
        ${
          showMore
            ? html`<button
                class="more icon"
                part="more"
                aria-label="More commands"
                aria-expanded=${this.moreOpen}
                @click=${this.toggleMore}
              >
                ${unsafeSVG(iconMarkup("More"))}
              </button>`
            : null
        }
        ${this.moreOpen ? this.renderOverflow() : null}
      </div>
    `;
  }

  private renderOverflow() {
    const secondary = [...this.querySelectorAll<HTMLElement>('[slot="secondary"]')]
      .flatMap((item) =>
        item instanceof HTMLSlotElement ? item.assignedElements({ flatten: true }) : [item],
      )
      .map((item) => {
        const clone = item.cloneNode(true) as HTMLElement;
        clone.removeAttribute("slot");
        clone.removeAttribute("id");
        /* The bar puts icon-carrying secondary commands in the OverflowWithMenuIcons state
           (AppBarButton_Partial.cpp :285-297 picks it when any secondary has an icon, which
           the Gallery's all have); the toggle-button variant of the overflow row is not
           ported. */
        clone.setAttribute("overflow", "");
        return clone;
      });
    return html`<winui-command-bar-flyout class="overflow" stacked .hidden=${false}
      >${secondary}</winui-command-bar-flyout
    >`;
  }

  protected override firstUpdated() {
    this.syncCommands();
    onChildrenChange(this, () => this.syncCommands());
    this.addEventListener("invoke", () => (this.moreOpen = false));
    this.addEventListener("keydown", (event: KeyboardEvent) => {
      if (event.key === "Escape") this.moreOpen = false;
    });
  }

  protected override updated(changed: Map<PropertyKey, unknown>) {
    if (changed.has("isOpen") && this.isOpen) this.moreOpen = false;
    if (changed.has("moreOpen") && this.moreOpen) {
      const flyout = this.renderRoot.querySelector("winui-command-bar-flyout");
      if (flyout) popupEnter(flyout, "popup");
    }
  }

  private syncCommands() {
    this.hasSecondary = this.querySelector('[slot="secondary"]') !== null;
    const position = this.defaultLabelPosition === "right" ? "right" : "bottom";
    for (const item of this.querySelectorAll<HTMLElement>(":not([slot])")) {
      if (item.tagName.startsWith("WINUI-")) item.setAttribute("label-position", position);
    }
    for (const item of this.querySelectorAll<HTMLElement>('[slot="secondary"]')) {
      item.setAttribute("label-position", position);
    }
  }

  private toggleMore() {
    this.moreOpen = !this.moreOpen;
  }

  override connectedCallback() {
    super.connectedCallback();
    document.addEventListener("pointerdown", this.dismiss);
  }

  override disconnectedCallback() {
    document.removeEventListener("pointerdown", this.dismiss);
    super.disconnectedCallback();
  }

  private dismiss = (event: PointerEvent) => {
    // Close only when the pointer lands outside the overflow presenter, not merely outside the
    // bar: the bar itself can span the whole window, as in the sample page.
    const flyout = this.renderRoot.querySelector("winui-command-bar-flyout");
    if (this.moreOpen && flyout && !event.composedPath().includes(flyout)) this.moreOpen = false;
  };
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-command-bar": WinUICommandBar;
  }
}
