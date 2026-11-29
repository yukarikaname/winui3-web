import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";

/**
 * `winui-selector-bar`: a row of pill-shaped filters, the control the Gallery's home page uses
 * to switch between Recently visited and Favorites.
 *
 * The metrics are the Gallery's own `TokenViewSelectorBarItemStyle`: padding 23,5,23,6, a 1px
 * border, and a 16px corner radius (a full pill at 32px). Selection is the accent; the fill
 * eases over 83ms, the duration of the `BrushTransition` the style declares.
 */
@customElement("winui-selector-bar")
export class WinUISelectorBar extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
      }
      .items {
        display: flex;
        gap: 8px;
      }
    `,
  ];

  @property() selected = "";

  protected override render() {
    return html`<div class="items" part="items"><slot></slot></div>`;
  }

  protected override firstUpdated() {
    this.addEventListener("selector-select", this.onSelect as EventListener);
  }

  private onSelect = (event: Event) => {
    const item = event.target as WinUISelectorBarItem;
    if (!item.value || item.disabled) return;
    this.selected = item.value;
    this.syncSelection();
    this.dispatchEvent(
      new CustomEvent("selection-change", { detail: item.value, bubbles: true, composed: true }),
    );
  };

  protected override updated() {
    this.syncSelection();
  }

  private syncSelection() {
    const items = [...this.querySelectorAll<WinUISelectorBarItem>("winui-selector-bar-item")];
    /* SelectorBar selects its first item when none is asked for; a sample's IsSelected wins. */
    if (!this.selected && items.length) {
      this.selected = items.find((item) => item.selected)?.value ?? items[0].value;
    }
    for (const item of items) item.toggleAttribute("selected", item.value === this.selected);
  }
}

/** `winui-selector-bar-item`: one pill. The slot is the label, `icon` is a Fluent icon name. */
@customElement("winui-selector-bar-item")
export class WinUISelectorBarItem extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
      }
      button {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 5px 23px 6px;
        border: 1px solid var(--winui-control-stroke-default);
        border-radius: 16px;
        background: var(--winui-control-fill-default);
        color: var(--winui-text-primary);
        font: inherit;
        font-weight: 400;
        cursor: default;
        transition:
          background var(--winui-duration-faster) var(--winui-ease-standard),
          border-color var(--winui-duration-faster) var(--winui-ease-standard),
          color var(--winui-duration-faster) var(--winui-ease-standard);
      }
      button:hover {
        background: var(--winui-control-fill-secondary);
      }
      button:active {
        color: var(--winui-text-secondary);
      }
      :host([selected]) button {
        background: var(--winui-accent);
        border-color: var(--winui-accent);
        color: var(--winui-text-on-accent);
      }
      :host([selected]) button:hover {
        background: color-mix(in srgb, var(--winui-accent) 90%, var(--winui-text-on-accent) 10%);
      }
      :host([selected]) button:active {
        background: color-mix(in srgb, var(--winui-accent) 80%, var(--winui-text-on-accent) 20%);
      }
      .icon {
        font-size: 16px;
      }
      :host([disabled]) button {
        color: var(--winui-text-disabled);
        pointer-events: none;
      }
    `,
  ];

  @property() value = "";
  @property() icon = "";
  @property({ type: Boolean, reflect: true }) selected = false;
  @property({ type: Boolean, reflect: true }) disabled = false;

  protected override render() {
    return html`
      <button type="button" part="button" @click=${this.onClick}>
        ${
          this.icon
            ? html`<span class="icon" aria-hidden="true">${unsafeSVG(iconMarkup(this.icon))}</span>`
            : null
        }
        <span><slot></slot></span>
      </button>
    `;
  }

  private onClick() {
    this.dispatchEvent(new CustomEvent("selector-select", { bubbles: true, composed: true }));
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-selector-bar": WinUISelectorBar;
    "winui-selector-bar-item": WinUISelectorBarItem;
  }
}
