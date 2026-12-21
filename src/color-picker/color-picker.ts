import { css, html, nothing } from "lit";
import { customElement, property } from "lit/decorators.js";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";

type Rgb = { r: number; g: number; b: number; a: number };

/* ColorConversion.cpp's RgbToHsv/HsvToRgb in the browser's numbers: h in degrees,
   s and v in 0..1, channels 0..255. */
function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const delta = max - min;
  let h = 0;
  if (delta !== 0) {
    if (max === r) h = ((g - b) / delta) % 6;
    else if (max === g) h = (b - r) / delta + 2;
    else h = (r - g) / delta + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : delta / max, v: max / 255 };
}

function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  const sector = Math.floor(h / 60) % 6;
  const f = h / 60 - Math.floor(h / 60);
  const p = v * (1 - s);
  const q = v * (1 - f * s);
  const t = v * (1 - (1 - f) * s);
  const legs = [
    [v, t, p],
    [q, v, p],
    [p, v, t],
    [p, q, v],
    [t, p, v],
    [v, p, q],
  ];
  const [r, g, b] = legs[sector] ?? [v, t, p];
  return { r: Math.round(r * 255), g: Math.round(g * 255), b: Math.round(b * 255) };
}

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const clamp255 = (value: number) => Math.min(255, Math.max(0, Math.round(value)));

/**
 * `winui-color-picker`: the spectrum, the value and alpha sliders and the text entries.
 *
 * ColorPicker_themeresources.xaml sizes the vertical form between
 * `ColorPickerVerticalOrientationMinWidth` 312 and `...MaxWidth` 392 (the same for the height),
 * and each slider is a 12px bar whose thumb is an 18px circle around a 10px dot
 * (`SliderHorizontalThumbWidth`/`Height`; `ColorPickerSliderInnerThumbWidth`/`Height`).
 *
 * The part switches follow ColorPicker.cpp's UpdateVisualState: the value slider is the
 * ThirdDimensionSlider (IsColorSliderVisible), the alpha slider shows when alpha is enabled and
 * visible, the More button collapses the text entries until it is opened, and the alpha text
 * input needs alpha enabled as well. The defaults come from ColorPicker.properties.cpp: alpha
 * and the More button start off, every other part starts on. The hex box is #AARRGGBB with alpha
 * (RgbaToHex, MaxLength 9) and #RRGGBB without (RgbToHex, MaxLength 7).
 */
@customElement("winui-color-picker")
export class WinUIColorPicker extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        min-width: 312px;
        max-width: 392px;
        min-height: 312px;
        max-height: 392px;
        padding: 0 4px;
      }
      .spectrum-row {
        display: flex;
        gap: 12px;
        margin-bottom: 16px;
      }
      .spectrum {
        position: relative;
        flex: 1;
        height: 220px;
        border-radius: 4px;
        background:
          linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent),
          hsl(var(--hue, 0) 100% 50%);
        cursor: default;
      }
      .marker {
        position: absolute;
        width: 12px;
        height: 12px;
        margin: -6px 0 0 -6px;
        border: 2px solid #fff;
        border-radius: 50%;
        box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.4);
        box-sizing: border-box;
      }
      /* ColorPreviewRectangleGrid: 44px wide, checkered behind the picked color. */
      .preview {
        width: 44px;
        border-radius: 4px;
        border: 1px solid var(--winui-control-stroke-default);
        box-sizing: border-box;
        background:
          linear-gradient(rgba(255, 255, 255, 0.75), rgba(255, 255, 255, 0.75)),
          repeating-conic-gradient(#ccc 0 25%, #fff 0 50%) 0 0 / 8px 8px;
        overflow: hidden;
      }
      .preview .swatch {
        display: block;
        width: 100%;
        height: 100%;
      }
      .slider {
        position: relative;
        height: 12px;
        border-radius: 6px;
        cursor: default;
      }
      /* ThirdDimensionSliderGrid Margin 0,0,0,6; AlphaSliderGrid Margin 0,0,0,16. */
      .slider.value {
        margin-bottom: 6px;
      }
      .slider.alpha {
        margin-bottom: 16px;
        background:
          linear-gradient(to right, transparent, var(--solid, #f00)),
          repeating-conic-gradient(#ccc 0 25%, #fff 0 50%) 0 0 / 8px 8px;
      }
      /* ColorPicker.xaml:435-447: the thumb is the slider's 18px circle (SliderHorizontal-
         ThumbWidth/Height, Slider_themeresources.xaml:169-170) -- a 1px
         ControlElevationBorderBrush edge, a 0.33-to-1.0 gradient from the secondary to the
         default stroke (Common_themeresources_any.xaml:186-191) taken here at its midpoint
         the way --winui-text-control-border does -- over ControlSolidFillColorDefault
         (:228 in light, :24 in dark), with a 10px ellipse of TextFillColorPrimary inside
         (ColorPickerSliderInnerThumbWidth/Height, ColorPicker_themeresources.xaml:33-34).
         The solid fill has no token and the generator's palette is not in this checkout,
         so it is inlined; it is the one place that reads it. */
      .thumb {
        position: absolute;
        top: -3px;
        width: 18px;
        height: 18px;
        margin-inline-start: -9px;
        border: 1px solid
          color-mix(
            in srgb,
            var(--winui-control-stroke-secondary) 50%,
            var(--winui-control-stroke-default) 50%
          );
        border-radius: 50%;
        background: rgba(255, 255, 255, 1);
        box-sizing: border-box;
      }
      :host([data-theme="dark"]) .thumb {
        background: rgba(69, 69, 69, 1);
      }
      /* (18px - 2x1px border - 10px dot) / 2 = 3px of ring around the dot. */
      .thumb::after {
        content: "";
        position: absolute;
        inset: 3px;
        border-radius: 50%;
        background: var(--winui-text-primary);
      }
      /* MoreEntriesPanel Margin 0,0,0,12; the More button is a transparent right-aligned
         toggle (MinHeight 32, MinWidth 120, Padding 0) with the E70D/E70E chevron. */
      .entries {
        margin-bottom: 12px;
      }
      .more {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 8px;
        width: 100%;
        min-height: 32px;
        min-width: 120px;
        padding: 0;
        border: none;
        background: transparent;
        color: var(--winui-text-primary);
        font: inherit;
        cursor: default;
      }
      .more .glyph {
        font-size: 12px;
        display: inline-flex;
      }
      .entry-grid {
        display: flex;
        flex-direction: column;
      }
      /* HexTextBox Width 132, right-aligned at the top of the entry grid. */
      .entry-grid .hex {
        align-self: flex-end;
        width: 132px;
      }
      .channel-row,
      .alpha-row {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-top: 12px;
      }
      .channel-row input,
      .alpha-row input {
        width: 120px;
      }
      .channel-label {
        flex: 1;
      }
      input {
        flex: 1;
        min-width: 0;
        min-height: 32px;
        padding: 3px 6px 6px 10px;
        border: 1px solid var(--winui-control-stroke-default);
        border-bottom-color: var(--winui-control-strong-stroke-default);
        border-radius: 4px;
        background: var(--winui-control-fill-default);
        color: var(--winui-text-primary);
        font: inherit;
      }
      .channel-row input,
      .alpha-row input,
      .entry-grid .hex {
        flex: none;
      }
    `,
  ];

  /** #AARRGGBB, the shape WinUI's Color is written in (RgbaToHex). */
  @property() color = "#FF0067C0";

  /* The part switches the Gallery's ColorPickerPage binds from its checkboxes; the defaults
     are ColorPicker.properties.cpp's. */
  @property({ type: Boolean, reflect: true, attribute: "is-alpha-enabled" })
  isAlphaEnabled = false;
  @property({ type: Boolean, reflect: true, attribute: "is-color-slider-visible" })
  isColorSliderVisible = true;
  @property({ type: Boolean, reflect: true, attribute: "is-alpha-slider-visible" })
  isAlphaSliderVisible = true;
  @property({ type: Boolean, reflect: true, attribute: "is-alpha-text-input-visible" })
  isAlphaTextInputVisible = true;
  @property({ type: Boolean, reflect: true, attribute: "is-color-channel-text-input-visible" })
  isColorChannelTextInputVisible = true;
  @property({ type: Boolean, reflect: true, attribute: "is-hex-input-visible" })
  isHexInputVisible = true;
  @property({ type: Boolean, reflect: true, attribute: "is-more-button-visible" })
  isMoreButtonVisible = false;

  /** m_textEntryGridOpened: the More button's expand toggle (ColorPicker.cpp:766). */
  @property({ attribute: false }) textEntryGridOpened = false;

  protected override render() {
    const { r, g, b, a } = this.bytes();
    const hsv = rgbToHsv(r, g, b);
    const full = hsvToRgb(hsv.h, hsv.s, 1);
    const entriesOpen = !this.isMoreButtonVisible || this.textEntryGridOpened;
    return html`
      <div class="spectrum-row">
        <div
          class="spectrum"
          part="spectrum"
          style=${`--hue: ${hsv.h}`}
          @pointerdown=${this.pickSpectrum}
        >
          <span class="marker" style="left: ${hsv.s * 100}%; top: ${(1 - hsv.v) * 100}%"></span>
        </div>
        <div class="preview" part="preview">
          <span class="swatch" style=${`background: rgba(${r}, ${g}, ${b}, ${a / 255})`}></span>
        </div>
      </div>
      ${
        this.isColorSliderVisible
          ? html`<div
              class="slider value"
              part="value-slider"
              style=${`background: linear-gradient(to right, #000, rgb(${full.r}, ${full.g}, ${full.b}))`}
              @pointerdown=${this.pickValue}
            >
              <span class="thumb" style="left: ${hsv.v * 100}%"></span>
            </div>`
          : nothing
      }
      ${
        this.isAlphaEnabled && this.isAlphaSliderVisible
          ? html`<div
              class="slider alpha"
              part="alpha-slider"
              style=${`--solid: rgb(${r}, ${g}, ${b})`}
              @pointerdown=${this.pickAlpha}
            >
              <span class="thumb" style="left: ${(a / 255) * 100}%"></span>
            </div>`
          : nothing
      }
      <div class="entries">
        ${
          this.isMoreButtonVisible
            ? html`<button class="more" type="button" @click=${this.toggleEntries}>
                <span>${this.textEntryGridOpened ? "Less" : "More"}</span>
                <span class="glyph"
                  >${unsafeSVG(iconMarkup(this.textEntryGridOpened ? "ChevronUp" : "ChevronDown"))}</span
                >
              </button>`
            : nothing
        }
        ${
          entriesOpen
            ? html`<div class="entry-grid">
                ${
                  this.isHexInputVisible
                    ? html`<input
                        class="hex"
                        maxlength=${this.isAlphaEnabled ? 9 : 7}
                        .value=${this.hexText()}
                        @change=${this.onHex}
                      />`
                    : nothing
                }
                ${
                  this.isColorChannelTextInputVisible
                    ? html`<div class="channels">
                        ${this.channelRow("Red", "r", r)} ${this.channelRow("Green", "g", g)}
                        ${this.channelRow("Blue", "b", b)}
                      </div>`
                    : nothing
                }
                ${
                  this.isAlphaEnabled && this.isAlphaTextInputVisible
                    ? html`<div class="alpha-row">
                        <input
                          class="alpha-text"
                          maxlength="4"
                          .value=${Math.round((a / 255) * 100) + "%"}
                          @change=${this.onAlphaText}
                        />
                        <span class="channel-label">Opacity</span>
                      </div>`
                    : nothing
                }
              </div>`
            : nothing
        }
      </div>
    `;
  }

  private bytes(): Rgb {
    const raw = this.color.replace("#", "");
    // WinUI writes a Color as #AARRGGBB; accept the six-digit form too.
    const hex = raw.length === 6 ? "FF" + raw : raw;
    const channel = (from: number) => {
      const value = parseInt(hex.slice(from, from + 2), 16);
      return Number.isFinite(value) ? value : 0;
    };
    return { r: channel(2), g: channel(4), b: channel(6), a: channel(0) };
  }

  private pair(value: number): string {
    return value.toString(16).padStart(2, "0").toUpperCase();
  }

  /** RgbaToHex writes #AARRGGBB, RgbToHex writes #RRGGBB (ColorConversion.cpp:256-307). */
  private hexText(): string {
    const { r, g, b, a } = this.bytes();
    const rgb = "#" + this.pair(r) + this.pair(g) + this.pair(b);
    return this.isAlphaEnabled ? "#" + this.pair(a) + rgb.slice(1) : rgb;
  }

  private channelRow(label: string, key: "r" | "g" | "b", value: number) {
    return html`<div class="channel-row">
      <input
        inputmode="numeric"
        maxlength="3"
        data-channel=${key}
        .value=${String(value)}
        @change=${this.onChannel}
      />
      <span class="channel-label">${label}</span>
    </div>`;
  }

  private toggleEntries() {
    this.textEntryGridOpened = !this.textEntryGridOpened;
  }

  private onHex(event: Event) {
    const input = event.target as HTMLInputElement;
    const raw = input.value.trim().replace("#", "").toUpperCase();
    if (!/^(?:[0-9A-F]{6}|[0-9A-F]{8})$/.test(raw)) {
      input.value = this.hexText();
      return;
    }
    if (raw.length === 6 && this.isAlphaEnabled) {
      // The box shows eight digits with alpha; a six-digit edit keeps the current alpha.
      this.emit("#" + this.pair(this.bytes().a) + raw);
      return;
    }
    this.emit(raw.length === 6 ? "#FF" + raw : "#" + raw);
  }

  private onChannel(event: Event) {
    const input = event.target as HTMLInputElement;
    const key = input.dataset.channel as "r" | "g" | "b" | undefined;
    if (!key) return;
    const value = clamp255(Number(input.value));
    const next = this.bytes();
    next[key] = Number.isFinite(value) ? value : 0;
    input.value = String(next[key]);
    this.emitRgb(next);
  }

  private onAlphaText(event: Event) {
    const input = event.target as HTMLInputElement;
    const percent = Number(input.value.replace("%", "").trim());
    const clamped = Math.min(100, Math.max(0, Math.round(Number.isFinite(percent) ? percent : 0)));
    const next = this.bytes();
    next.a = Math.round((clamped / 100) * 255);
    input.value = clamped + "%";
    this.emitRgb(next);
  }

  private emitRgb({ r, g, b, a }: Rgb) {
    this.emit("#" + this.pair(a) + this.pair(r) + this.pair(g) + this.pair(b));
  }

  private setHsv(h: number, s: number, v: number) {
    const next = hsvToRgb(h, s, v);
    this.emitRgb({ ...next, a: this.bytes().a });
  }

  private drag(event: PointerEvent, apply: (x: number, y: number) => void) {
    const target = event.currentTarget as HTMLElement;
    const move = (e: PointerEvent) => {
      const rect = target.getBoundingClientRect();
      apply((e.clientX - rect.left) / rect.width, (e.clientY - rect.top) / rect.height);
    };
    move(event);
    target.setPointerCapture(event.pointerId);
    const up = () => {
      target.removeEventListener("pointermove", move);
      target.removeEventListener("pointerup", up);
      target.removeEventListener("pointercancel", up);
    };
    target.addEventListener("pointermove", move);
    target.addEventListener("pointerup", up);
    target.addEventListener("pointercancel", up);
  }

  /* The spectrum is the saturation/value square: x is saturation, y is value (top is bright),
     matching its white-to-hue and black-to-hue gradients. */
  private pickSpectrum = (event: PointerEvent) =>
    this.drag(event, (x, y) => {
      const { r, g, b } = this.bytes();
      const hsv = rgbToHsv(r, g, b);
      this.setHsv(hsv.h, clamp01(x), clamp01(1 - y));
    });

  private pickValue = (event: PointerEvent) =>
    this.drag(event, (x) => {
      const { r, g, b } = this.bytes();
      const hsv = rgbToHsv(r, g, b);
      this.setHsv(hsv.h, hsv.s, clamp01(x));
    });

  private pickAlpha = (event: PointerEvent) =>
    this.drag(event, (x) => {
      const next = this.bytes();
      next.a = clamp255(clamp01(x) * 255);
      this.emitRgb(next);
    });

  private emit(color: string) {
    this.color = color;
    this.dispatchEvent(
      new CustomEvent("color-change", { detail: color, bubbles: true, composed: true }),
    );
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-color-picker": WinUIColorPicker;
  }
}
