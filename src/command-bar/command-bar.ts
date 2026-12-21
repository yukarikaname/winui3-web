import { css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { onChildrenChange } from "../internal/children.js";
import { iconMarkup } from "../internal/icons.js";
import { popupEnter } from "../motion/motion.js";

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
        gap: 4px;
      }
      .secondary-inline {
        display: flex;
        align-items: center;
        gap: 4px;
      }
      .more {
        display: grid;
        place-items: center;
        width: 40px;
        height: 48px;
        margin-inline-start: auto;
        padding: 0;
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: inherit;
        font-size: 20px;
        cursor: default;
      }
      .more:hover {
        background: var(--winui-subtle-fill-secondary);
      }
      .more:active {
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
    return html`
      <div class="bar" part="bar" role="toolbar">
        <slot></slot>
        ${this.isOpen ? html`<div class="secondary-inline"><slot name="secondary"></slot></div>` : null}
        ${
          this.hasSecondary && !this.isOpen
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
        clone.setAttribute("label-position", "right");
        return clone;
      });
    return html`<winui-command-bar-flyout class="overflow" .hidden=${false}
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
