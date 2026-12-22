import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";

/**
 * `winui-tile`: the linked card the Gallery puts under its hero image.
 *
 * 232x172 with an 8px radius, the framework's `AcrylicBackgroundFillColorDefault` as the wash
 * (we reach the same pixel with the Mica tint at half opacity) and `SurfaceStrokeColorFlyout`
 * as a 1px edge. The layout is the control's: 24px padding, a 36px media row, 16px between the
 * rows, title in `BodyStrongTextBlockStyle`, description in `CaptionTextBlockStyle`, and the
 * open glyph tucked into the bottom-right corner. Tile.xaml:64 draws that glyph as the raw
 * `E8A7`; the table is keyed by the Symbol enum's names and does not carry it, so the corner
 * shows the set's `OpenFile` instead.
 */
@customElement("winui-tile")
export class WinUITile extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        flex: none;
        width: 232px;
        height: 172px;
      }
      a {
        position: relative;
        isolation: isolate;
        display: flex;
        flex-direction: column;
        gap: 16px;
        height: 100%;
        padding: 24px;
        border: 1px solid var(--winui-surface-stroke-flyout);
        border-radius: 8px;
        /* Tile.xaml: AcrylicBackgroundFillColorDefaultBrush, i.e. the hero blurred behind
           the card rather than a wash painted over it. */
        background: transparent;
        color: var(--winui-text-primary);
        text-decoration: none;
        overflow: hidden;
      }
      a::before {
        content: "";
        position: absolute;
        inset: 0;
        z-index: -1;
        border-radius: inherit;
        background-color: color-mix(
          in srgb,
          var(--winui-acrylic-tint) calc(var(--winui-acrylic-tint-opacity) * 100%),
          transparent
        );
        -webkit-backdrop-filter: blur(var(--winui-acrylic-blur)) saturate(1.1);
        backdrop-filter: blur(var(--winui-acrylic-blur)) saturate(1.1);
      }
      a:focus-visible {
        outline: 2px solid var(--winui-text-primary);
        outline-offset: 2px;
      }
      .media {
        display: flex;
        align-items: center;
        height: 36px;
      }
      .media ::slotted(img) {
        height: 36px;
        width: auto;
        display: block;
      }
      .media ::slotted(svg) {
        height: 36px;
        width: auto;
      }
      .text {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      h3 {
        margin: 0;
        font-size: var(--winui-text-body, 14px);
        line-height: var(--winui-leading-body, 20px);
        font-weight: 600;
      }
      p {
        margin: 0;
        font-size: var(--winui-text-caption, 12px);
        line-height: var(--winui-leading-caption, 16px);
        color: var(--winui-text-secondary);
      }
      .open {
        position: absolute;
        inset-inline-end: 12px;
        bottom: 12px;
        font-size: 14px;
        color: var(--winui-text-secondary);
      }
    `,
  ];

  @property() heading = "";
  @property() description = "";
  @property() href = "";

  protected override render() {
    return html`
      <a part="tile" href=${this.href} target="_blank" rel="noreferrer">
        <div class="media" part="media"><slot name="media"></slot></div>
        <div class="text">
          <h3>${this.heading}</h3>
          <p>${this.description}</p>
        </div>
        <span class="open icon" aria-hidden="true">${unsafeSVG(iconMarkup("OpenFile"))}</span>
      </a>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-tile": WinUITile;
  }
}
