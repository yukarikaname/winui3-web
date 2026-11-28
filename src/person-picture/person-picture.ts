import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";

/**
 * `winui-person-picture`: the round profile picture WinUI 3 draws from initials or an image.
 *
 * PersonPicture.xaml: the style sets Width and Height to 96, SemiBold text at 40px for the
 * initials, `PersonPictureEllipseFillThemeBrush` (ControlAltFillColorQuarternary) behind it and a
 * 1px `CardStrokeColorDefault` edge. A badge is a 2px-stroked accent ellipse pinned to the
 * bottom right with `PersonPictureBadgeGridMargin` 0,-4,-4,0.
 */
@customElement("winui-person-picture")
export class WinUIPersonPicture extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-block;
        width: 96px;
        height: 96px;
      }
      .root {
        position: relative;
        width: 100%;
        height: 100%;
        border: 1px solid var(--winui-card-stroke);
        border-radius: 50%;
        background: var(--winui-control-alt-fill-quarternary);
        display: grid;
        place-items: center;
        overflow: hidden;
        box-sizing: border-box;
      }
      img {
        width: 100%;
        height: 100%;
        object-fit: cover;
      }
      .initials {
        font-size: 40px;
        font-weight: 600;
        line-height: 1;
        color: var(--winui-text-primary);
      }
      .badge {
        position: absolute;
        inset-inline-end: -4px;
        bottom: -4px;
        width: 20px;
        height: 20px;
        border: 2px solid var(--winui-accent);
        border-radius: 50%;
        background: var(--winui-accent);
        box-sizing: border-box;
      }
    `,
  ];

  @property() initials = "";
  @property() image = "";
  @property({ type: Boolean, reflect: true }) badge = false;

  protected override render() {
    return html`
      <div class="root" part="root">
        ${
          this.image
            ? html`<img src=${this.image} alt="" />`
            : html`<span class="initials">${this.initials || "\u200b"}</span>`
        }
        ${this.badge ? html`<span class="badge" aria-hidden="true"></span>` : null}
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-person-picture": WinUIPersonPicture;
  }
}
