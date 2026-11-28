import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { generatedStyles } from "./hyperlink-button.generated.js";

/**
 * `winui-hyperlink-button`: an accent-coloured button that opens a URI.
 *
 * HyperlinkButton_themeresources.xaml keeps the button's metrics (`ButtonPadding` 11,5,11,6,
 * `ControlCornerRadius` 4) and swaps the fill for nothing: the background is transparent,
 * pointer over is `HyperlinkButtonBackgroundPointerOver` (the 3.5% `SubtleFillColorSecondary`),
 * pressed the 2.4% tertiary, and the text is the accent. The template declares no underline.
 */
@customElement("winui-hyperlink-button")
export class WinUIHyperlinkButton extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
      }
      a {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        min-height: 32px;
        padding: 5px 11px 6px;
        border-radius: 4px;
        color: var(--winui-accent);
        text-decoration: none;
        cursor: default;
        /* HyperlinkButton_themeresources.xaml: BrushTransition 83ms on the presenter. */
        transition: background var(--winui-duration-faster) var(--winui-ease-standard);
      }
      a:focus-visible {
        outline: 2px solid var(--winui-text-primary);
        outline-offset: 1px;
      }
      :host([disabled]) a {
        pointer-events: none;
      }
      .icon {
        display: inline-flex;
      }
      @media (forced-colors: active) {
        a {
          color: LinkText;
        }
        :host([disabled]) a {
          color: GrayText;
        }
      }
    `,
    generatedStyles,
  ];

  @property() href = "";
  @property({ type: Boolean, reflect: true }) disabled = false;

  protected override render() {
    return html`<a href=${this.href || "#"} target="_blank" rel="noreferrer" part="link"
      ><slot></slot
    ></a>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-hyperlink-button": WinUIHyperlinkButton;
  }
}
