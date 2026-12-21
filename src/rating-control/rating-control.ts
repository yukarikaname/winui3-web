import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property, state } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";

/**
 * `winui-rating-control`: five stars that report a value.
 *
 * RatingControl_themeresources.xaml gives the glyphs and brushes: `MUX_RatingControlDefaultFontInfo`
 * uses E735 for a set star and E734 for a clear one, `RatingControlSelectedForeground` is the
 * accent, `RatingControlUnselectedForeground` is TextFillColorSecondary and
 * `RatingControlPlaceholderForeground` is TextFillColorPrimary. `RatingControlItemSpacing`
 * fixes the spacing at 8px and `RatingControlFontSizeForRendering` the glyph at 32
 * (RatingControl_themeresources.xaml:39-40) -- the theme's own comment notes the 32 is twice
 * the default size, rendered double and scaled down -- so `star-size` defaults to 32. The
 * caption keeps the template's own 4,0,20,0 margin (RatingControl.xaml:61), 12px past the
 * last star per c_captionSpacing (RatingControl.cpp:17).
 *
 * Value follows RatingControl.cpp: -1 (c_noValueSetSentinel) means no value is set, and
 * PlaceholderValue is the display hint shown while no value is set -- UpdateRatingItemsAppearance
 * crops the foreground stars to the value, or to the placeholder when the value is unset, and
 * the Placeholder state paints them in RatingControlPlaceholderForeground. A fractional value
 * crops the last star to its fraction (the Gallery's slider steps by 0.5).
 *
 * The pointer-over preview follows the same function: over the row, the foreground shows
 * ceil(mousePercentage * MaxRating()) stars -- in the accent when a value is set (PointerOverSet
 * keeps RatingControlSelectedForeground), in ControlAltFillColorTertiary when none is (the
 * PointerOverPlaceholder/Unselected states) -- and the empty stars never brighten. The handlers
 * gate on IsReadOnly (RatingControl.cpp:838,855).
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
        position: relative;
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
      /* The foreground star crops to its fraction of the cell, the way UpdateRatingItemsAppearance
         clips each foreground item's rectangle. */
      .fill {
        position: absolute;
        top: 0;
        left: 0;
        bottom: 0;
        overflow: hidden;
        color: var(--winui-accent);
      }
      .fill.placeholder {
        color: var(--winui-text-primary);
      }
      /* The pointer over an unset row previews in ControlAltFillColorTertiary; the empty
         stars keep their secondary colour -- the template's states only repaint the
         foreground presenter. */
      .fill.hover-unset {
        color: var(--winui-control-alt-fill-tertiary);
      }
      :host([disabled]) button {
        color: var(--winui-text-disabled);
        pointer-events: none;
      }
      :host([disabled]) .fill {
        color: var(--winui-text-disabled);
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
  /** RatingControl.Value: -1 (c_noValueSetSentinel) is "no value set". */
  @property({ type: Number }) value = -1;
  /** RatingControl.PlaceholderValue: the hint shown while no value is set, -1 for none. */
  @property({ type: Number, attribute: "placeholder-value" }) placeholderValue = -1;
  @property({ type: Number }) max = 5;
  @property({ type: Number, attribute: "star-size" }) starSize = 32;
  @property({ type: Boolean, reflect: true }) disabled = false;
  /* RatingControl.cpp: the input handlers gate on IsReadOnly (lines 838/855/906), and
     SetRatingTo clears only when IsClearEnabled. The defaults are RatingControl.properties.cpp's:
     clearing on, read-only off. */
  @property({ type: Boolean, attribute: "is-read-only", reflect: true }) isReadOnly = false;
  @property({ type: Boolean, attribute: "is-clear-enabled", reflect: true }) isClearEnabled = true;

  /** The pointer's position across the star row, 0..1; null when it stands off. */
  @state() private hoverFraction: number | null = null;

  protected override firstUpdated() {
    this.addEventListener("pointermove", this.onPointerMove);
    this.addEventListener("pointerleave", this.onPointerLeave);
  }

  override disconnectedCallback() {
    this.removeEventListener("pointermove", this.onPointerMove);
    this.removeEventListener("pointerleave", this.onPointerLeave);
    super.disconnectedCallback();
  }

  private onPointerMove = (event: PointerEvent) => {
    const buttons = this.renderRoot.querySelectorAll("button");
    const first = buttons[0] as HTMLElement | undefined;
    const last = buttons[buttons.length - 1] as HTMLElement | undefined;
    if (!first || !last) return;
    const left = first.getBoundingClientRect().left;
    // CalculateActualRatingWidth: the star row without the caption; the percentage runs from
    // the first item across the row (RatingControl.cpp:845). Past its edge the background
    // stack panel sees no pointer, so the preview stands down.
    const width = last.getBoundingClientRect().right - left;
    if (width <= 0) return;
    const x = event.clientX - left;
    this.hoverFraction = x < 0 || x > width ? null : Math.min(1, Math.max(0, x / width));
  };

  private onPointerLeave = () => {
    this.hoverFraction = null;
  };

  protected override render() {
    const hasValue = this.value > -1;
    // UpdateRatingItemsAppearance: the set value wins; the placeholder shows while no value is
    // set; with neither, the foreground is cropped out entirely.
    const hasPlaceholder = !hasValue && this.placeholderValue > -1;
    // The hover handlers gate on IsReadOnly, and a disabled control takes no pointer.
    const hovering = this.hoverFraction !== null && !this.isReadOnly && !this.disabled;
    const shown = hovering
      ? Math.ceil(this.hoverFraction! * this.max)
      : hasValue
        ? this.value
        : hasPlaceholder
          ? this.placeholderValue
          : 0;
    const fillKind = hovering
      ? hasValue
        ? ""
        : " hover-unset"
      : hasValue
        ? ""
        : hasPlaceholder
          ? " placeholder"
          : "";
    return html`
      ${Array.from({ length: this.max }, (_, index) => {
        const fill = Math.min(1, Math.max(0, shown - index));
        return html`
          <button
            type="button"
            part="star"
            aria-label=${String(index + 1) + " star" + (index === 0 ? "" : "s")}
            style=${"--rating-star-size: " + this.starSize + "px"}
            @click=${() => this.rate(index + 1)}
          >
            ${unsafeSVG(iconMarkup("FavoriteStar"))}
            ${
              fill > 0
                ? html`<span class=${"fill" + fillKind} style="width: ${fill * 100}%"
                    >${unsafeSVG(iconMarkup("FavoriteStarFill"))}</span
                  >`
                : null
            }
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
      // (SetRatingTo: with IsClearEnabled off the held value stands). Clearing restores the
      // no-value sentinel.
      if (this.isClearEnabled && this.value > -1) {
        this.value = -1;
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
