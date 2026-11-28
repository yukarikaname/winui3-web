import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";

/**
 * `winui-pips-pager`: the row of dots that pages a small set of views.
 *
 * PipsPager_themeresources.xaml gives the brushes: `PipsPagerSelectionIndicatorForeground` and
 * `...ForegroundSelected` are both ControlStrongFillColorDefault, and pointer over is
 * TextFillColorSecondary, so selection is carried by the shape rather than the colour. The
 * geometry is computed in TemplateSettings, so dot size, the selected pill's width and the gap
 * are attributes here and the values below are this library's.
 */
@customElement("winui-pips-pager")
export class WinUIPipsPager extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
        align-items: center;
        gap: var(--pips-gap, 12px);
      }
      button {
        width: var(--pips-size, 8px);
        height: var(--pips-size, 8px);
        padding: 0;
        border: 0;
        border-radius: calc(var(--pips-size, 8px) / 2);
        background: var(--winui-control-strong-fill);
        cursor: default;
        transition: width var(--winui-duration-faster) var(--winui-ease-standard);
      }
      button:hover {
        background: var(--winui-text-secondary);
      }
      button[aria-current="true"] {
        width: calc(var(--pips-size, 8px) * 2);
      }
    `,
  ];

  @property({ type: Number }) pages = 5;
  @property({ type: Number }) selected = 0;
  @property({ type: Number, attribute: "pip-size" }) pipSize = 8;
  @property({ type: Number, attribute: "pip-gap" }) pipGap = 12;

  protected override render() {
    return html`
      ${Array.from(
        { length: this.pages },
        (_, index) => html`
          <button
            type="button"
            part="pip"
            aria-current=${String(index === this.selected)}
            aria-label=${String(index + 1)}
            @click=${() => this.select(index)}
          ></button>
        `,
      )}
    `;
  }

  private select(index: number) {
    this.selected = index;
    this.dispatchEvent(
      new CustomEvent("selection-change", { detail: index, bubbles: true, composed: true }),
    );
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-pips-pager": WinUIPipsPager;
  }
}
