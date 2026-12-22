import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { generatedStyles } from "./button.generated.js";
import { showFlyout } from "../internal/flyout.js";

export type ButtonAppearance = "standard" | "accent" | "subtle";

/**
 * `winui-button`: the WinUI 3 button.
 *
 * Metrics are the framework's: `ButtonPadding` 11,5,11,6, `ControlCornerRadius` 4, and the
 * three fills come from the palette (`ControlFillColorDefault`, `…Secondary`, `…Tertiary`).
 * Button_themeresources.xaml publishes no MinHeight -- the 32px floor is the control height
 * the port carries over, not a cited value; the 40px min-width is likewise a port-side floor
 * with no source (a 16px icon plus the padding and border lands on exactly 40 anyway).
 * Transitions use the framework's 83ms BrushTransition (Button_themeresources.xaml:174)
 * and its standard curve. FontWeight is Normal (:164), forced here so a button inside bold
 * text does not inherit it.
 */
@customElement("winui-button")
export class WinUIButton extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        position: relative;
        justify-content: center;
        min-height: 32px;
        min-width: 40px;
        padding: 5px 11px 6px;
        /* The standard border is ControlElevationBorderBrush, painted by ::after. */
        border: 1px solid transparent;
        border-radius: 4px;
        background: var(--winui-button-background);
        color: var(--winui-button-foreground);
        font-weight: 400; /* FontWeight Normal, Button_themeresources.xaml:164 */
        cursor: default;
        user-select: none;
        /* Button_themeresources.xaml: BrushTransition Duration="0:0:0.083" on the presenter. */
        transition:
          background var(--winui-duration-faster) var(--winui-ease-standard),
          border-color var(--winui-duration-faster) var(--winui-ease-standard),
          color var(--winui-duration-faster) var(--winui-ease-standard);
      }
      :host([horizontal-content-alignment="left" i]) {
        justify-content: flex-start;
      }
      :host([horizontal-content-alignment="right" i]) {
        justify-content: flex-end;
      }
      :host([horizontal-content-alignment="stretch" i]) ::slotted(*) {
        flex: 1;
      }
      :host([vertical-content-alignment="top" i]) {
        align-items: flex-start;
      }
      :host([vertical-content-alignment="bottom" i]) {
        align-items: flex-end;
      }
      :host([vertical-content-alignment="stretch" i]) {
        align-items: stretch;
      }
      :host(:hover) {
        background: var(--winui-button-background-hover);
        color: var(--winui-button-foreground-hover);
      }
      :host(:active) {
        background: var(--winui-button-background-pressed);
        color: var(--winui-button-foreground-pressed);
      }
      :host([disabled]) {
        background: var(--winui-button-background-disabled);
        color: var(--winui-button-foreground-disabled);
        border-color: var(--winui-control-stroke-default);
        pointer-events: none;
      }
      /*
       * AccentFillColorDefault and its Secondary/Tertiary states are produced by the system from
       * the user's accent, so generic.xaml does not publish them. The fill is the measured
       * accent; the two states are that accent mixed with the on-accent colour, which is the
       * direction the system takes it.
       */
      :host([appearance="accent"]) {
        background: var(--winui-accent);
        border-color: var(--winui-control-stroke-default);
        border-bottom-color: var(--winui-control-stroke-secondary);
        color: var(--winui-accent-button-foreground);
      }
      :host([appearance="accent"]:hover) {
        background: color-mix(
          in srgb,
          var(--winui-accent) 90%,
          var(--winui-accent-button-foreground) 10%
        );
        color: var(--winui-accent-button-foreground-hover);
      }
      :host([appearance="accent"]:active) {
        background: color-mix(
          in srgb,
          var(--winui-accent) 80%,
          var(--winui-accent-button-foreground) 20%
        );
        color: var(--winui-accent-button-foreground-pressed);
      }
      :host([appearance="subtle"]) {
        background: transparent;
        border-color: transparent;
      }
      :host([appearance="subtle"]:hover) {
        background: var(--winui-control-fill-secondary);
      }
      :host([appearance="subtle"]:active) {
        background: var(--winui-control-fill-tertiary);
      }
      /* WinUI's focus visual is a double ring -- a 2px FocusStrokeColorOuter outside a 1px
         FocusStrokeColorInner (Common_themeresources_any.xaml:54-55,258-259), the colours
         inverted between the themes. --winui-text-primary carries the outer colour exactly in
         both, so the port draws that ring alone; the inner ring is contrast redundancy the
         sources place at an inset only the running gallery can read, so it stays out. */
      :host(:focus-visible) {
        outline: 2px solid var(--winui-text-primary);
        outline-offset: 1px;
      }
      ::slotted(.icon) {
        margin-inline-end: 8px;
      }
      /* HighContrast keeps the accent visible through Highlight, as WinUI's theme
         dictionaries do, instead of letting the platform flatten it to ButtonFace. */
      @media (forced-colors: active) {
        :host {
          border-color: ButtonText;
        }
        :host([appearance="accent"]) {
          forced-color-adjust: none;
          background: Highlight;
          border-color: Highlight;
          color: HighlightText;
        }
        :host([disabled]) {
          border-color: GrayText;
          color: GrayText;
        }
      }
      :host::after {
        content: "";
        position: absolute;
        inset: 0;
        border-radius: inherit;
        padding: 1px;
        pointer-events: none;
        -webkit-mask:
          linear-gradient(#000 0 0) content-box,
          linear-gradient(#000 0 0);
        -webkit-mask-composite: xor;
        mask-composite: exclude;
      }
    `,
    generatedStyles,
  ];

  @property({ reflect: true }) appearance: ButtonAppearance = "standard";
  @property({ attribute: false }) flyout:
    (HTMLElement & { show?: (anchor: Element) => void }) | null = null;
  @property({ attribute: "horizontal-content-alignment", reflect: true })
  horizontalContentAlignment = "Center";
  @property({ attribute: "vertical-content-alignment", reflect: true })
  verticalContentAlignment = "Center";
  @property({ type: Number, attribute: "position-in-set" }) positionInSet = 0;
  @property({ type: Number, attribute: "size-of-set" }) sizeOfSet = 0;
  @property({ type: Boolean, reflect: true }) disabled = false;
  private ownsFlyout = false;

  protected override firstUpdated() {
    this.setAttribute("role", "button");
    this.addEventListener("click", this.openFlyout);
    this.addEventListener("keydown", this.onKeydown);
    if (this.flyout && (!this.flyout.isConnected || this.flyout.parentElement === this)) {
      document.body.append(this.flyout);
      this.ownsFlyout = true;
    }
  }

  protected override updated() {
    this.tabIndex = this.disabled ? -1 : 0;
    this.setAttribute("aria-disabled", String(this.disabled));
    if (this.positionInSet > 0) this.setAttribute("aria-posinset", String(this.positionInSet));
    else this.removeAttribute("aria-posinset");
    if (this.sizeOfSet > 0) this.setAttribute("aria-setsize", String(this.sizeOfSet));
    else this.removeAttribute("aria-setsize");
  }

  override disconnectedCallback() {
    if (this.ownsFlyout) this.flyout?.remove();
    this.ownsFlyout = false;
    super.disconnectedCallback();
  }

  private onKeydown = (event: KeyboardEvent) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      this.openFlyout();
    }
  };

  private openFlyout = () => {
    if (this.disabled || !this.flyout) return;
    void showFlyout(this.flyout, this);
  };

  protected override render() {
    return html`<slot></slot>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-button": WinUIButton;
  }
}
