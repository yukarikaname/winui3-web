import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";
import { showFlyout } from "../internal/flyout.js";

/**
 * `winui-app-bar-button`: an icon with a label underneath, as a CommandBar lays it out.
 *
 * AppBarButton_themeresources.xaml: the FullSize button is 68 wide (:133) over a 64-tall
 * ContentRoot (`AppBarThemeMinHeight`, CommandBar_themeresources.xaml:71); the icon is 16px
 * (`AppBarButtonContentHeight`, generic.xaml:19462) at margin 0,16,0,2 (:115), and the 12px
 * label (:105) sits below at margin 2,0,2,8 (:118). Hover/press paint an inset pill
 * (InnerBorder margin 2,6,2,6, :121), not the whole button. IsCompact keeps the 64 box but
 * pulls the pill's bottom to 22 (:122); LabelOnRight widens to content and drops the box to
 * 48 (AppBarButton_Partial.cpp:535 sets Width=NaN).
 */
@customElement("winui-app-bar-button")
export class WinUIAppBarButton extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
      }
      /* FullSize is the base shape: rows stack from the top of the 64px box, so the six
         leftover pixels fall under the label (Auto grid rows, AppBarButton_themeresources.xaml
         :359-373). */
      button {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-start;
        width: 68px;
        min-height: 64px;
        border: 0;
        padding: 0; /* the UA button padding (1px 6px) would offset the icon and label */
        background: transparent;
        color: var(--winui-text-primary);
        font: inherit;
        cursor: default;
      }
      /* Hover and press paint on AppBarButtonInnerBorder, not the whole button: margin
         2,6,2,6 (:121), ControlCornerRadius, BackgroundSizing=InnerBorderEdge (:139), and an
         83ms BrushTransition (:357). */
      button::before {
        content: "";
        position: absolute;
        inset: 6px 2px;
        border-radius: 4px;
        transition: background var(--winui-duration-faster) var(--winui-ease-standard);
      }
      button:hover::before {
        background: var(--winui-subtle-fill-secondary);
      }
      button:active::before {
        background: var(--winui-subtle-fill-tertiary);
      }
      .icon {
        position: relative;
        margin: 16px 0 2px;
        font-size: 16px;
      }
      img.icon {
        width: 16px;
        height: 16px;
        object-fit: contain;
      }
      .glyph {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 16px;
        height: 16px;
        line-height: 16px;
      }
      .label {
        position: relative;
        margin: 0 2px 8px;
        font-size: 12px;
        line-height: 16px;
        text-align: center;
      }
      /* The wrap budget is the 68px button less the label's 2px side margins
         (TextWrapping=Wrap, :372). LabelOnRight widths itself to content instead
         (AppBarButton_Partial.cpp:535), and the overflow row clips its own text, so neither
         wraps here. */
      :host(:not([label-position="right"]):not([overflow])) .label {
        max-width: 64px;
        overflow-wrap: break-word;
      }
      /* LabelOnRight: the box drops to AppBarThemeCompactHeight 48
         (CommandBar_themeresources.xaml:72), the icon takes margin 12,16,0,10 (:113) and the
         left-aligned label 8,16,12,10 (:120). */
      :host([label-position="right"]) button {
        flex-direction: row;
        align-items: flex-start;
        width: auto;
        min-height: 48px;
      }
      :host([label-position="right"]) .icon {
        margin: 16px 0 10px 12px;
      }
      :host([label-position="right"]) .label {
        margin: 16px 12px 10px 8px;
        max-width: none;
        text-align: left;
      }
      /* IsCompact goes to the Compact state (AppBarButtonHelpers.h:181): the label hides and
         the pill's margin becomes 2,6,2,22 (:122). The state never touches MinHeight, so the
         box stays 64 tall and the pill keeps its 36px height around the icon. */
      :host([compact]) button::before {
        inset: 6px 2px 22px;
      }
      :host([compact]) .label {
        display: none;
      }
      /* UseOverflowStyle: every secondary command in the Gallery has an icon, so the bar puts
         all rows in OverflowWithMenuIcons (AppBarButton_themeresources.xaml:213-228) — a 16px
         icon at margin 12,0,12,0, vertically centred, beside 14px control text at margin
         38,0,12,0 with 0,5,0,8 padding, clipped (TextTrimming=Clip); the hover pill insets
         4,0,4,0 (:123) and the row has no minimum height. The grid-cell margins become flex
         margins: the text's 38px left edge lands 10px past the icon's right edge. */
      :host([overflow]) button {
        flex-direction: row;
        align-items: center;
        width: 100%;
        min-height: 0;
      }
      :host([overflow]) .icon {
        margin: 0 0 0 12px;
      }
      :host([overflow]) .label {
        flex: 1;
        min-width: 0;
        margin: 0 12px 0 10px;
        padding: 5px 0 8px;
        font-size: 14px;
        line-height: normal;
        text-align: left;
        white-space: nowrap;
        overflow: hidden;
        max-width: none;
      }
      :host([overflow]) button::before {
        inset: 0 4px;
      }
      /* The CommandBarFlyout hosts its own button template
         (CommandBarFlyout_themeresources.xaml:127): icon-only — the template's TextLabel is
         Collapsed (:300) — at least 40 wide (ContentRoot MinWidth, :285) and as tall as the
         40px row it sits in (:1046), the icon centred (IconAndLabelPanel, :291); the hover
         pill insets 2 all round (CommandBarFlyoutAppBarButtonInnerBorderMargin, :107) with
         the same 83ms BrushTransition (:283). */
      :host([in-flyout]) button {
        width: auto;
        min-width: 40px;
        min-height: 40px;
        align-items: center;
        justify-content: center;
      }
      :host([in-flyout]) .icon {
        margin: 0;
      }
      :host([in-flyout]) .label {
        display: none;
      }
      :host([in-flyout]) button::before {
        inset: 2px;
      }
      :host([disabled]) button,
      button:disabled {
        color: var(--winui-text-disabled);
        pointer-events: none;
      }
    `,
  ];

  @property() icon = "";
  /** FontIcon glyph content, used when the sample passes an IconElement rather than a symbol. */
  @property({ attribute: "icon-glyph" }) iconGlyph = "";
  /** BitmapIcon source, likewise. */
  @property({ attribute: "icon-src" }) iconSrc = "";
  /** CommandBarDefaultLabelPosition: Right puts the label beside the icon. */
  @property({ attribute: "label-position" }) labelPosition = "";
  /** UseOverflowStyle: the button becomes a menu row in the CommandBar overflow presenter. */
  @property({ type: Boolean, reflect: true }) overflow = false;
  /** The CommandBarFlyout hosts its own button template: icon-only, at least 40 wide. */
  @property({ type: Boolean, reflect: true, attribute: "in-flyout" }) inFlyout = false;
  @property() label = "";
  @property({ attribute: false }) command: {
    execute: (parameter?: unknown) => void;
    canExecute?: (parameter?: unknown) => boolean;
    addEventListener?: (type: string, listener: () => void) => void;
    removeEventListener?: (type: string, listener: () => void) => void;
  } | null = null;
  @property({ attribute: false }) commandParameter: unknown = null;
  @property({ attribute: false }) flyout:
    (HTMLElement & { show?: (anchor: Element) => void }) | null = null;
  @property({ type: Boolean, attribute: "is-compact" })
  get isCompact() {
    return this.compact;
  }
  set isCompact(value: boolean) {
    this.compact = value;
  }
  @property({ type: Boolean, reflect: true }) compact = false;
  @property({ type: Boolean, reflect: true }) disabled = false;
  private ownsFlyout = false;

  protected override firstUpdated() {
    if (this.flyout && (!this.flyout.isConnected || this.flyout.parentElement === this)) {
      document.body.append(this.flyout);
      this.ownsFlyout = true;
    }
  }

  protected override render() {
    return html`
      <button type="button" part="button" ?disabled=${this.isDisabled()} @click=${this.invoke}>
        ${
          this.iconSrc
            ? html`<img class="icon" src=${this.iconSrc} alt="" />`
            : this.iconGlyph
              ? html`<span class="icon glyph" aria-hidden="true">${this.iconGlyph}</span>`
              : html`<span class="icon" aria-hidden="true"
                  >${unsafeSVG(iconMarkup(this.icon))}</span
                >`
        }
        <span class="label">${this.label}</span>
      </button>
    `;
  }

  protected override updated(changed: Map<PropertyKey, unknown>) {
    if (!changed.has("command")) return;
    const previous = changed.get("command") as typeof this.command;
    previous?.removeEventListener?.("can-execute-change", this.onCanExecuteChange);
    this.command?.addEventListener?.("can-execute-change", this.onCanExecuteChange);
  }

  override disconnectedCallback() {
    this.command?.removeEventListener?.("can-execute-change", this.onCanExecuteChange);
    if (this.ownsFlyout) this.flyout?.remove();
    this.ownsFlyout = false;
    super.disconnectedCallback();
  }

  private onCanExecuteChange = () => this.requestUpdate();

  private isDisabled() {
    return this.disabled || this.command?.canExecute?.(this.commandParameter) === false;
  }

  private invoke() {
    if (this.flyout) {
      void showFlyout(this.flyout, this);
    }
    this.command?.execute(this.commandParameter);
    this.dispatchEvent(new CustomEvent("invoke", { bubbles: true, composed: true }));
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-app-bar-button": WinUIAppBarButton;
  }
}
