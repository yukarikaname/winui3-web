import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { iconMarkup, iconNameForGlyph } from "../internal/icons.js";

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
        background: var(--winui-accent);
      }
      .badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-width: 4px;
        min-height: 4px;
        border-radius: 2px;
        background: inherit;
        color: var(--winui-accent-button-foreground);
      }
      .badge[data-value="true"] {
        min-height: 16px;
        padding: 0 4px;
        border-radius: 8px;
        font-size: 11px;
        line-height: 16px;
      }
      .badge[data-icon="true"] {
        min-height: 16px;
        padding: 0 4px 2px;
        border-radius: 8px;
        font-size: 11px;
      }
      /* InfoBadgeIconHeight is 9 in the Light dictionary (InfoBadge_themeresources.xaml:25)
         and 8 in Default (:11), which dark falls back to. The padding is the font icon's
         4,0,4,2 margin (:14) -- the port draws glyph-shaped SVGs. */
      .badge[data-icon="true"] svg {
        width: 12px;
        height: 9px;
      }
      :host([data-theme="dark"]) .badge[data-icon="true"] svg {
        height: 8px;
      }
      /* HighContrast puts the height back at 9 (:39), whatever the theme. */
      @media (forced-colors: active) {
        .badge[data-icon="true"] svg {
          height: 9px;
        }
      }
      :host([severity="informational"]) {
        background: var(--winui-attention-background);
        color: var(--winui-text-primary);
      }
      :host([severity="success"]) {
        background: var(--winui-success);
      }
      :host([severity="caution"]) {
        background: var(--winui-caution);
      }
      :host([severity="critical"]) {
        background: var(--winui-critical);
      }
    `,
  ];

  @property({ reflect: true }) value = "";
  @property({ attribute: "icon-source" }) iconSource = "";
  @property({ reflect: true }) severity: InfoBadgeSeverity = "attention";

  protected override render() {
    // InfoBadge::OnDisplayKindPropertiesChanged gives a nonnegative Value priority over icons.
    const hasValue = this.value !== "" && Number(this.value) >= 0;
    const hasIcon = !hasValue && this.iconSource !== "";
    return html`<span class="badge" part="badge" data-value=${hasValue} data-icon=${hasIcon}>
      ${hasValue ? this.value : hasIcon ? unsafeSVG(iconMarkup(iconNameForGlyph(this.iconSource))) : null}
    </span>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-info-badge": WinUIInfoBadge;
  }
}
