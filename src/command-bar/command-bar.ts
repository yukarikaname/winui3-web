import { css, html } from "lit";
import { customElement } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";

/**
 * `winui-command-bar`: the row of commands above a surface.
 *
 * CommandBar_themeresources.xaml: the content root is `AppBarThemeCompactHeight` (40) tall on a
 * transparent background (`CommandBarBackground` is ControlFillColorTransparentBrush) with the
 * items in a horizontal row. The overflow ellipsis is E712 at 20px; overflow itself is left to
 * the page.
 */
@customElement("winui-command-bar")
export class WinUICommandBar extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: flex;
        align-items: center;
        gap: 4px;
        min-height: 40px;
        background: transparent;
      }
    `,
  ];

  protected override render() {
    return html`<slot></slot>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-command-bar": WinUICommandBar;
  }
}
