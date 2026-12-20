import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";

/**
 * `winui-rating-control`: five stars that report a value.
 *
 * RatingControl_themeresources.xaml gives the glyphs and brushes: `MUX_RatingControlDefaultFontInfo`
 * uses E735 for a set star and E734 for a clear one, `RatingControlSelectedForeground` is the
 * accent, `RatingControlUnselectedForeground` is TextFillColorSecondary and
 * `RatingControlPlaceholderForeground` is TextFillColorPrimary while the pointer is over the row.
 * The template's own comment fixes the item spacing at 8px; the glyph size comes from
 * RatingItemFontInfo, which this checkout does not carry, so it is the `star-size` attribute.
 */
@customElement("winui-rating-control")
export class WinUIRatingControl extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
        align-items: center;
        gap: 8px;
      }
      button {
        display: grid;
        place-items: center;
        padding: 0;
        border: 0;
        background: transparent;
        color: var(--winui-text-secondary);
        font-size: var(--rating-star-size, 32px);
        line-height: 1;
        cursor: default;
      }
      button[data-set="true"] {
        color: var(--winui-accent);
      }
      :host(:hover) button {
        color: var(--winui-text-primary);
      }
      :host(:hover) button[data-set="true"] {
        color: var(--winui-accent);
      }
      :host([disabled]) button {
        color: var(--winui-text-disabled);
        pointer-events: none;
      }
      .caption {
        margin: 0 20px 0 4px;
        color: var(--winui-text-secondary);
        font-size: 12px;
        line-height: 16px;
      }
    `,
  ];

  /** CaptionTextBlockStyle beside the stars (12px, secondary foreground). */
  @property() caption = "";
  @property({ type: Number }) value = 0;
  @property({ type: Number }) max = 5;
  @property({ type: Number, attribute: "star-size" }) starSize = 32;
  @property({ type: Boolean, reflect: true }) disabled = false;
  /* RatingControl.cpp: the input handlers gate on IsReadOnly (lines 838/855/906), and
     SetRatingTo clears only when IsClearEnabled. The defaults are RatingControl.properties.cpp's:
     clearing on, read-only off. */
  @property({ type: Boolean, attribute: "is-read-only", reflect: true }) isReadOnly = false;
  @property({ type: Boolean, attribute: "is-clear-enabled", reflect: true }) isClearEnabled = true;

  protected override render() {
    return html`
      ${Array.from({ length: this.max }, (_, index) => {
        const set = index < this.value;
        return html`
          <button
            type="button"
            part="star"
            data-set=${String(set)}
            aria-label=${String(index + 1) + " star" + (index === 0 ? "" : "s")}
            style=${"--rating-star-size: " + this.starSize + "px"}
            @click=${() => this.rate(index + 1)}
          >
            ${unsafeSVG(iconMarkup(set ? "FavoriteStarFill" : "FavoriteStar"))}
          </button>
        `;
      })}
      ${this.caption ? html`<span class="caption" part="caption">${this.caption}</span>` : null}
    `;
  }

  private rate(next: number) {
    if (this.isReadOnly) return;
    if (next === this.value) {
      // Clicking the current value clears the rating only when clearing is enabled
      // (SetRatingTo: with IsClearEnabled off the held value stands).
      if (this.isClearEnabled && this.value > 0) {
        this.value = 0;
        this.dispatchValueChange();
      }
      return;
    }
    this.value = next;
    this.dispatchValueChange();
  }

  private dispatchValueChange() {
    this.dispatchEvent(
      new CustomEvent("value-change", { detail: this.value, bubbles: true, composed: true }),
    );
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-rating-control": WinUIRatingControl;
  }
}
