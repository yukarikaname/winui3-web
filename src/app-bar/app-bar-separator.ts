import { css, html } from "lit";
import { customElement } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";

/**
 * `winui-app-bar-separator`: the divider a CommandBar draws between groups.
 *
 * AppBarSeparator_themeresources.xaml: a 1px Rectangle (`AppBarSeparatorWidth`), radius 0.5
 * (`AppBarSeparatorCornerRadius`), stretched to the bar's height less its 2,8,2,8 margin (:16),
 * filled with `AppBarSeparatorForeground` = DividerStrokeColorDefault (:6). Outside a
 * stretching context the line has no height, exactly as in the template.
 */
@customElement("winui-app-bar-separator")
export class WinUIAppBarSeparator extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-block;
        width: 1px;
        align-self: stretch;
        margin: 8px 2px;
        border-radius: 0.5px;
        background: var(--winui-divider);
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
