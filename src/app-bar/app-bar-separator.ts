import { css, html } from "lit";
import { customElement } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";

/**
 * `winui-app-bar-separator`: the divider a CommandBar draws between groups.
 *
 * The template is a 1px line in `AppBarSeparatorForeground`, held off the items by the bar's own
 * padding; `AppBarThemeMinHeight` (56) is the height it matches.
 */
@customElement("winui-app-bar-separator")
export class WinUIAppBarSeparator extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-block;
        width: 1px;
        height: 20px;
        margin: 0 8px;
        background: var(--winui-control-strong-stroke-default);
      }
    `,
  ];

  protected override render() {
    return html`<span></span>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-app-bar-separator": WinUIAppBarSeparator;
  }
}
