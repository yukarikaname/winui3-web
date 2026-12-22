import { css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { onChildrenChange } from "../internal/children.js";
import { iconMarkup } from "../internal/icons.js";
import { placeFlyout } from "../internal/flyout.js";

/**
 * `winui-command-bar-flyout`: the small command surface a right-click opens.
 *
 * CommandBarFlyout_themeresources.xaml: the flyout hosts its own CommandBar variant
 * (DefaultCommandBarFlyoutCommandBarStyle, :626) — a left-aligned horizontal row of icon-only
 * buttons (DefaultLabelPosition=Collapsed, :640; the button template's TextLabel is Collapsed,
 * :300) at Height 40 with margin 3,3,0,3 (:1046), beside an E712 16px ellipsis whose hover
 * pill insets 2,2,6,2 (:108). Secondary commands go behind it into an overflow presenter
 * (MinWidth 136, MaxWidth 440, MaxHeight 480, :531-537). The surface: DesktopAcrylic
 * (CommandBarFlyoutBackground, :5), a 1px ControlStrokeColorDefault border (:33),
 * OverlayCornerRadius 8 (CornerRadius_themeresources.xaml:6) and MaxWidth 440 (:639).
 */
@customElement("winui-command-bar-flyout")
export class WinUICommandBarFlyout extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        position: absolute;
        z-index: 35;
        display: block;
        /* The flyout's MaxWidth is 440 (:639); CommandBarOverflowPresenterBorderPadding is
           0 and the background is acrylic. */
        max-width: 440px;
        padding: 0;
        border: 1px solid var(--winui-surface-stroke-flyout);
        border-radius: 8px;
        background: color-mix(
          in srgb,
          var(--winui-acrylic-inapp-tint) calc(var(--winui-acrylic-inapp-luminosity) * 100%),
          transparent
        );
        -webkit-backdrop-filter: blur(var(--winui-acrylic-blur)) saturate(1.1);
        backdrop-filter: blur(var(--winui-acrylic-blur)) saturate(1.1);
        box-shadow: 0 8px 16px rgba(0, 0, 0, 0.14);
        box-sizing: border-box;
      }
      :host([hidden]) {
        display: none;
      }
      /* The primary row: icon-only buttons stretch to the 40px-tall strip, which sits at
         margin 3,3,0,3 inside the surface (PrimaryItemsControl, :1046). */
      .bar {
        position: relative;
        display: flex;
        align-items: stretch;
      }
      .commands {
        display: flex;
        align-items: stretch;
        margin: 3px 3px 3px 0;
      }
      /* The flyout's ellipsis: E712 at 16px (:1058), MinHeight 40 (:570). Hover and press
         paint on the ContentPresenter inset 2,2,6,2
         (CommandBarFlyoutAppBarEllipsisButtonInnerBorderMargin, :108), radius
         ControlCornerRadius, and the states swap the background with discrete keyframes
         (:589-601). */
      .more {
        position: relative;
        display: grid;
        place-items: center;
        align-self: stretch;
        min-height: 40px;
        padding: 0;
        border: 0;
        background: transparent;
        color: inherit;
        font-size: 16px;
        cursor: default;
      }
      .more::before {
        content: "";
        position: absolute;
        inset: 2px 6px 2px 2px;
        border-radius: 4px;
      }
      .more:hover::before {
        background: var(--winui-subtle-fill-secondary);
      }
      .more:active::before {
        background: var(--winui-subtle-fill-tertiary);
      }
      /* The overflow popup opens under the bar; the presenter's constraints are MinWidth 136,
         MaxWidth 440, MaxHeight 480 with a vertical scrollbar, and its border is 0
         (:530-537). */
      .overflow {
        position: absolute;
        top: calc(100% + 4px);
        inset-inline-start: 0;
        min-width: 136px;
        max-width: 440px;
        max-height: 480px;
        overflow-y: auto;
        border: 0;
      }
      /* The overflow-presenter mode stacks its rows; CommandBarOverflowPresenterMargin
         0,4,0,4 insets the list (generic.xaml:23768). */
      .stack {
        display: flex;
        flex-direction: column;
        margin: 4px 0;
      }
    `,
  ];

  @property() key = "";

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
    for (const item of secondary ? this.secondaryCommands : this.primaryCommands) item.remove();
    for (const item of items) {
      if (secondary) item.setAttribute("slot", "secondary");
      else item.removeAttribute("slot");
      this.append(item);
    }
    this.syncCommands();
    this.requestUpdate();
  }

  /** FlyoutPlacementMode: Auto, Bottom, Top, Left, Right or Full. */
  @property() placement = "auto";

  /** The overflow-presenter mode: a plain vertical list of rows, not a bar. */
  @property({ type: Boolean, reflect: true }) stacked = false;

  @property({ type: Boolean, reflect: true }) override hidden = true;

  @state() private moreOpen = false;

  /** Show beside an element, then keep the surface inside the viewport. */
  async show(anchor: Element) {
    this.hidden = false;
    await this.updateComplete;
    placeFlyout(this, anchor);
  }

  hide() {
    this.hidden = true;
  }

  protected override firstUpdated() {
    this.syncCommands();
    onChildrenChange(this, () => this.syncCommands());
    /* Invoking a command closes the surface, as a flyout does. */
    this.addEventListener("invoke", () => {
      this.moreOpen = false;
      this.hide();
    });
  }

  private syncCommands() {
    for (const item of this.querySelectorAll<HTMLElement>(
      "winui-app-bar-button, winui-app-bar-toggle-button",
    )) {
      /* The flyout's buttons are the icon-only rows of its own template; overflow rows keep
         their UseOverflowStyle metrics and show their label. */
      if (item.hasAttribute("overflow")) continue;
      item.setAttribute("in-flyout", "");
    }
  }

  private toggleMore() {
    this.moreOpen = !this.moreOpen;
  }

  private renderOverflow() {
    const secondary = [...this.querySelectorAll<HTMLElement>('[slot="secondary"]')].map((item) => {
      const clone = item.cloneNode(true) as HTMLElement;
      clone.removeAttribute("slot");
      clone.removeAttribute("id");
      /* The flyout's overflow template differs slightly from the bar's — its rows pad
         0,6,0,7 and margin 12,0,12,0 (CommandBarFlyout_themeresources.xaml:134-145, :301);
         the port reuses the bar's overflow row metrics. */
      clone.setAttribute("overflow", "");
      return clone;
    });
    return html`<winui-command-bar-flyout class="overflow" stacked .hidden=${false}
      >${secondary}</winui-command-bar-flyout
    >`;
  }

  protected override render() {
    if (this.stacked) {
      return html`<div class="stack"><slot></slot></div>`;
    }
    const hasSecondary = this.secondaryCommands.length > 0;
    return html`
      <div class="bar" part="bar">
        <div class="commands">
          <slot></slot>
        </div>
        ${
          hasSecondary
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
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-command-bar-flyout": WinUICommandBarFlyout;
  }
}
