import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";

/**
 * `winui-items-repeater`: a layout container with no chrome of its own.
 *
 * ItemsRepeater draws nothing; the `StackLayout` it normally carries is a column with
 * `Spacing` 0 by default, which is what `layout="stack"` and `spacing` reproduce. `wrap` and
 * `uniform-grid` map to the flex and grid layouts the control also accepts.
 */
@customElement("winui-items-repeater")
export class WinUIItemsRepeater extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
      }
      .items {
        display: flex;
        flex-direction: column;
        gap: var(--repeater-spacing, 0);
      }
      :host([layout="wrap"]) .items {
        flex-direction: row;
        flex-wrap: wrap;
      }
      :host([layout="uniform-grid"]) .items {
        display: grid;
        grid-template-columns: repeat(var(--repeater-columns, 3), minmax(0, 1fr));
      }
    `,
  ];

  @property({ reflect: true }) layout = "stack";
  @property({ type: Number }) spacing = 0;
  @property({ type: Number }) columns = 3;

  protected override render() {
    return html`<div class="items" role="list"><slot></slot></div>`;
  }

  protected override updated() {
    this.style.setProperty("--repeater-spacing", this.spacing + "px");
    this.style.setProperty("--repeater-columns", String(this.columns));
  }
}

/**
 * `winui-items-view`: the items control built on a repeater, with ItemContainer's chrome.
 *
 * ItemContainer.xaml gives each item the `ControlCornerRadius` 4 and the same selected and
 * pointer-over treatments as a list row; items here are `winui-list-view-item`, which already
 * carries that treatment and the 40px minimum height, so this element sets out the column.
 *
 * The default Layout is a `StackLayout` (ItemsView.xaml:11) whose item spacing is 0
 * (StackLayout.h:144), and ItemContainer adds no margin, so the rows sit flush.
 */
@customElement("winui-items-view")
export class WinUIItemsView extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
      }
      .items {
        display: flex;
        flex-direction: column;
      }
    `,
  ];

  protected override render() {
    return html`<div class="items" role="list"><slot></slot></div>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-items-repeater": WinUIItemsRepeater;
    "winui-items-view": WinUIItemsView;
  }
}
