import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { expand } from "../motion/motion.js";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";

/**
 * `winui-settings-card`: one row of a settings page, as the Windows Community Toolkit draws it.
 *
 * A card background with a 1px stroke, 16px of padding, an optional 16px icon, the header at
 * body size, the description in the secondary colour, and the action (a combo box, a button)
 * pinned to the right. The Settings page of the Gallery is built entirely from these.
 */
@customElement("winui-settings-card")
export class WinUISettingsCard extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
      }
      .card {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 16px;
        min-height: 68px;
        padding: 16px;
        border: 1px solid var(--winui-card-stroke);
        border-radius: 4px;
        background: var(--winui-card-fill);
      }
      .icon {
        display: inline-flex;
        font-size: 16px;
        color: var(--winui-text-primary);
      }
      .text {
        display: flex;
        flex: 1 1 200px;
        flex-direction: column;
        gap: 2px;
        min-width: 0;
      }
      .text strong {
        font-weight: 400;
      }
      .description {
        color: var(--winui-text-secondary);
        font-size: var(--winui-text-caption, 12px);
        line-height: var(--winui-leading-caption, 16px);
      }
      .action {
        display: flex;
        align-items: center;
        gap: 8px;
        flex: 0 1 auto;
        min-width: 0;
      }
      /* SettingsExpander: the card grows a chevron and holds child cards under itself. */
      .chevron {
        display: none;
        width: 32px;
        height: 32px;
        place-items: center;
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: inherit;
        font-size: 12px;
        cursor: default;
      }
      :host([expandable]) .chevron {
        display: grid;
      }
      .chevron:hover {
        background: var(--winui-subtle-fill-secondary);
      }
      :host([expanded]) .chevron {
        transform: rotate(180deg);
      }
      .children {
        display: none;
      }
      :host([expanded]) .children {
        display: block;
      }
      /* ContentAlignment="Vertical": the action drops under the text, as the toolkit does. */
      :host([vertical]) .card {
        display: grid;
        grid-template-columns: auto 1fr;
        align-items: start;
      }
      :host([vertical]) .action {
        grid-column: 1 / -1;
        flex-wrap: wrap;
      }
    `,
  ];

  @property() heading = "";
  @property() description = "";
  @property({ attribute: "header-icon" }) headerIcon = "";
  @property({ type: Boolean, reflect: true }) expandable = false;
  @property({ type: Boolean, reflect: true }) expanded = false;

  private toggle() {
    const children = this.renderRoot.querySelector<HTMLElement>(".children");
    const opening = !this.expanded;
    if (children && !opening) children.style.display = "block";
    this.expanded = opening;
    if (children) expand(children, opening);
  }

  protected override render() {
    return html`
      <div class="card" part="card">
        ${
          this.headerIcon
            ? html`<span class="icon" aria-hidden="true"
                >${unsafeSVG(iconMarkup(this.headerIcon))}</span
              >`
            : null
        }
        <div class="text">
          <strong>${this.heading}</strong>
          ${this.description ? html`<span class="description">${this.description}</span>` : null}
        </div>
        <div class="action"><slot></slot></div>
        ${
          this.expandable
            ? html`<button
                class="chevron icon"
                part="chevron"
                aria-label="Expand"
                @click=${this.toggle}
              >
                ${unsafeSVG(iconMarkup("chevron-down"))}
              </button>`
            : null
        }
      </div>
      <div class="children" part="children"><slot name="children"></slot></div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-settings-card": WinUISettingsCard;
  }
}
