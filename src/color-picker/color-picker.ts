import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";

/**
 * `winui-color-picker`: the spectrum, the value and alpha sliders and the hex field.
 *
 * ColorPicker_themeresources.xaml sizes the vertical form between
 * `ColorPickerVerticalOrientationMinWidth` 312 and `...MaxWidth` 392 (the same for the height),
 * and each slider is a 12px bar with a 10px inner thumb
 * (`ColorPickerSliderInnerThumbWidth`/`Height`).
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
      }
      .spectrum {
        position: relative;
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
      .slider {
        position: relative;
        height: 12px;
        margin-top: 12px;
        border-radius: 6px;
        cursor: default;
      }
      .slider.alpha {
        background:
          linear-gradient(to right, transparent, var(--solid, #f00)),
          repeating-conic-gradient(#ccc 0 25%, #fff 0 50%) 0 0 / 8px 8px;
      }
      .thumb {
        position: absolute;
        top: 1px;
        width: 10px;
        height: 10px;
        margin-inline-start: -5px;
        border: 1px solid var(--winui-control-stroke-default);
        border-radius: 50%;
        background: var(--winui-control-fill-default);
        box-sizing: border-box;
      }
      .row {
        display: flex;
        align-items: center;
        gap: 8px;
        margin-top: 12px;
      }
      .swatch {
        width: 32px;
        height: 32px;
        border: 1px solid var(--winui-card-stroke);
        border-radius: 4px;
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
    `,
  ];

  /** #AARRGGBB, the shape WinUI's Color is written in. */
  @property() color = "#FF0067C0";

  protected override render() {
    const rgb = this.rgb();
    return html`
      <div class="spectrum" part="spectrum" @pointerdown=${this.pickSpectrum}>
        <span class="marker" style="left: 50%; top: 50%"></span>
      </div>
      <div class="slider alpha" style=${`--solid: rgb(${rgb})`} @pointerdown=${this.pickAlpha}>
        <span class="thumb" style="left: 100%"></span>
      </div>
      <div class="row">
        <span class="swatch" style=${`background: rgb(${rgb})`}></span>
        <input .value=${this.color} @change=${this.onHex} />
      </div>
    `;
  }

  private rgb(): string {
    const raw = this.color.replace("#", "");
    // WinUI writes a Color as #AARRGGBB; accept the six-digit form too.
    const hex = raw.length === 6 ? "FF" + raw : raw;
    const r = parseInt(hex.slice(2, 4), 16);
    const g = parseInt(hex.slice(4, 6), 16);
    const b = parseInt(hex.slice(6, 8), 16);
    return `${r}, ${g}, ${b}`;
  }

  private pickSpectrum = () => this.emit(this.color);
  private pickAlpha = () => this.emit(this.color);

  private onHex(event: Event) {
    const raw = (event.target as HTMLInputElement).value.trim().replace("#", "").toUpperCase();
    const hex = raw.length === 6 ? "FF" + raw : raw;
    this.emit("#" + hex);
  }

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
