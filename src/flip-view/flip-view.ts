import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property, state } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { onChildrenChange } from "../internal/children.js";
import { iconMarkup } from "../internal/icons.js";

/**
 * `winui-flip-view`: one page at a time with previous and next buttons.
 *
 * FlipView_themeresources.xaml: the horizontal buttons are 16x38 with a 1px margin at the left
 * and right edges, their arrows are `FlipViewButtonFontSize` 8 (EDD9 back, EDDA forward) and a
 * press scales them by `FlipViewButtonScalePressed` 0.875 over the button's own fills.
 */
@customElement("winui-flip-view")
export class WinUIFlipView extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        position: relative;
        display: block;
      }
      .nav {
        position: absolute;
        top: 50%;
        display: grid;
        place-items: center;
        width: 16px;
        height: 38px;
        margin: 1px;
        border: 0;
        border-radius: 4px;
        background: var(--winui-flip-button, var(--winui-subtle-fill-secondary));
        color: var(--winui-text-primary);
        font-size: 8px;
        margin-top: -19px;
        cursor: default;
      }
      .nav:hover {
        background: var(--winui-subtle-fill-tertiary);
      }
      .nav:active {
        transform: scale(0.875);
      }
      .previous {
        inset-inline-start: 1px;
      }
      .next {
        inset-inline-end: 1px;
      }
      :host([hidden]) {
        display: none;
      }
    `,
  ];

  @property({ type: Number }) selected = 0;
  @state() private pages: HTMLElement[] = [];

  protected override render() {
    return html`
      <button
        class="nav previous flip"
        part="previous"
        aria-label="Previous"
        @click=${() => this.step(-1)}
      >
        ${unsafeSVG(iconMarkup("chevron-left"))}
      </button>
      <slot></slot>
      <button class="nav next flip" part="next" aria-label="Next" @click=${() => this.step(1)}>
        ${unsafeSVG(iconMarkup("chevron-right"))}
      </button>
    `;
  }

  protected override firstUpdated() {
    this.readPages();
    onChildrenChange(this, () => this.readPages());
  }

  private readPages() {
    this.pages = [...this.querySelectorAll("winui-flip-view-item")];
    this.pages.forEach((page, index) => {
      page.hidden = index !== this.selected;
    });
  }

  private step(direction: number) {
    if (this.pages.length === 0) return;
    const next = (this.selected + direction + this.pages.length) % this.pages.length;
    this.selected = next;
    this.pages.forEach((page, index) => {
      page.hidden = index !== next;
    });
    this.dispatchEvent(
      new CustomEvent("selection-change", { detail: next, bubbles: true, composed: true }),
    );
  }
}

/** One page. */
@customElement("winui-flip-view-item")
export class WinUIFlipViewItem extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
      }
      :host([hidden]) {
        display: none;
      }
    `,
  ];
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-flip-view": WinUIFlipView;
    "winui-flip-view-item": WinUIFlipViewItem;
  }
}
