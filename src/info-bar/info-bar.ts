import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";

export type InfoBarSeverity = "informational" | "success" | "warning" | "error";

/* The gallery draws this icon in two layers: a background glyph, F136, filled with the
   severity colour, and the severity symbol -- F13F, F13E, F13C, F13D -- in
   TextFillColorInverse over it (InfoBar_themeresources.xaml:70-74). The port draws one
   severity-coloured glyph from the generated set: the F13x codes are not Symbol-enum names,
   so the table compiled from SegoeIcons.ttf -- a font this checkout does not carry -- does
   not include them, and their shapes are published nowhere else to copy. */
const GLYPHS: Record<InfoBarSeverity, string> = {
  informational: "Info",
  success: "Completed",
  warning: "Warning",
  error: "ErrorBadge",
};

/**
 * `winui-info-bar`: the inline message WinUI shows above a page's content.
 *
 * Metrics from InfoBar_themeresources.xaml: `InfoBarMinHeight` 48, `ControlCornerRadius`,
 * `CardStrokeColorDefaultBrush` as the 1px edge, `InfoBarContentRootPadding` 16,0,0,0, an icon
 * at 16px with `InfoBarIconMargin` 0,16,14,16, both texts at 14px, and a 38x38 close button
 * holding a 16px glyph. Each severity takes its own `SystemFillColor*Background`.
 */
@customElement("winui-info-bar")
export class WinUIInfoBar extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
      }
      .root {
        display: grid;
        grid-template-columns: auto 1fr auto;
        align-items: start;
        min-height: 48px;
        padding: 0 0 0 16px;
        border: 1px solid var(--winui-card-stroke);
        border-radius: 4px;
        background: var(--info-background, var(--winui-attention-background));
        color: var(--winui-text-primary);
      }
      .icon {
        margin: 16px 14px 16px 0;
        font-size: 16px;
        color: var(--info-foreground, var(--winui-text-primary));
      }
      /*
       * InfoBarPanel: the title and message share one line while they fit, with
       * InfoBarMessageHorizontalOrientationMargin's 12px between them, and stack with
       * InfoBarMessageVerticalOrientationMargin's 4px row gap once they do not.
       * InfoBarPanelMargin adds the 16px on the trailing edge.
       */
      .text {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        column-gap: 12px;
        row-gap: 4px;
        margin: 14px 16px 18px 0;
        min-width: 0;
      }
      .title {
        font-weight: 600;
      }
      .message {
        margin: 0;
      }
      .action:empty {
        display: none;
      }
      .close {
        display: grid;
        place-items: center;
        width: 38px;
        height: 38px;
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: inherit;
        font-size: 16px;
        cursor: default;
      }
      .close:hover {
        background: var(--winui-subtle-fill-secondary);
      }
      :host([severity="success"]) .root {
        --info-background: var(--winui-success-background);
        --info-foreground: var(--winui-success);
      }
      :host([severity="warning"]) .root {
        --info-background: var(--winui-caution-background);
        --info-foreground: var(--winui-caution);
      }
      :host([severity="error"]) .root {
        --info-background: var(--winui-critical-background);
        --info-foreground: var(--winui-critical);
      }
      :host(:not([is-open])),
      :host([closed]) {
        display: none;
      }
    `,
  ];

  @property({ reflect: true }) severity: InfoBarSeverity = "informational";
  @property() heading = "";
  @property() message = "";
  @property({ attribute: "icon-source" }) iconSource = "";
  @property({
    type: Boolean,
    attribute: "is-icon-visible",
    converter: { fromAttribute: (value) => value !== null && value !== "false" },
  })
  isIconVisible = true;
  /** InfoBar.IsOpen defaults to false; the Gallery sets it explicitly. */
  @property({ type: Boolean, reflect: true, attribute: "is-open" }) isOpen = false;
  @property({
    type: Boolean,
    attribute: "is-closable",
    converter: { fromAttribute: (value) => value !== null && value !== "false" },
  })
  isClosable = true;
  /** A ButtonBase or HyperlinkButton displayed by InfoBarPanel. */
  @property({ attribute: false }) actionButton: HTMLElement | null = null;
  /** @deprecated Use is-open. */
  @property({ type: Boolean, reflect: true }) closed = true;

  protected override willUpdate(changed: Map<PropertyKey, unknown>) {
    if (changed.has("isOpen")) this.closed = !this.isOpen;
    else if (changed.has("closed")) this.isOpen = !this.closed;
  }

  protected override render() {
    return html`
      <div class="root" part="root" role="status">
        ${
          this.isIconVisible
            ? html`<span class="icon" aria-hidden="true">
                ${unsafeSVG(iconMarkup(this.iconSource || GLYPHS[this.severity]))}
              </span>`
            : null
        }
        <div class="text">
          ${this.heading ? html`<div class="title">${this.heading}</div>` : null}
          ${this.message ? html`<p class="message">${this.message}</p>` : null}
          <div class="action" part="action">${this.actionButton}<slot name="action"></slot></div>
          <slot></slot>
        </div>
        ${
          this.isClosable
            ? html`<button
                class="close icon"
                part="close"
                aria-label="Close"
                @click=${this.dismiss}
              >
                ${unsafeSVG(iconMarkup("Cancel"))}
              </button>`
            : null
        }
      </div>
    `;
  }

  private dismiss() {
    this.isOpen = false;
    this.closed = true;
    this.dispatchEvent(new CustomEvent("closed", { bubbles: true, composed: true }));
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-info-bar": WinUIInfoBar;
  }
}
