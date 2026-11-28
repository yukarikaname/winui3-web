import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";

export type InfoBadgeSeverity = "attention" | "informational" | "success" | "caution" | "critical";

/**
 * `winui-info-badge`: the dot or count badge that marks an item.
 *
 * InfoBadge_themeresources.xaml: `InfoBadgeMinWidth` and `InfoBadgeMinHeight` are 4, the padding
 * is 0 and `InfoBadgeValueFontSize` is 11, so the bare form is a 4x4 dot. The value form's box
 * is computed in TemplateSettings (the corner radius follows the height), so this library picks
 * a 16px pill and says so; the fills come from the severity keys the theme defines.
 */
@customElement("winui-info-badge")
export class WinUIInfoBadge extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
      }
      .badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 4px;
        min-height: 4px;
        border-radius: 2px;
        background: var(--winui-accent);
        color: var(--winui-accent-button-foreground);
      }
      :host([value]:not([value=""])) .badge {
        min-height: 16px;
        padding: 0 4px;
        border-radius: 8px;
        font-size: 11px;
        line-height: 16px;
      }
      :host([severity="informational"]) .badge {
        background: var(--winui-attention-background);
        color: var(--winui-text-primary);
      }
      :host([severity="success"]) .badge {
        background: var(--winui-success);
      }
      :host([severity="caution"]) .badge {
        background: var(--winui-caution);
      }
      :host([severity="critical"]) .badge {
        background: var(--winui-critical);
      }
    `,
  ];

  @property({ reflect: true }) value = "";
  @property({ reflect: true }) severity: InfoBadgeSeverity = "attention";

  protected override render() {
    return html`<span class="badge" part="badge">${this.value}</span>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-info-badge": WinUIInfoBadge;
  }
}
