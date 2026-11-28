import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { popupEnter } from "../motion/motion.js";

/**
 * `winui-content-dialog`: a modal surface with a title, content and actions.
 *
 * ContentDialog_themeresources.xaml: `ContentDialogPadding` 24, `ContentDialogMinWidth` 320,
 * `ContentDialogMaxWidth` 548, a `ContentDialogBorderWidth` of 1, the 8px overlay radius and
 * `ContentDialogButtonSpacing` 8 between actions. The title is 20px SemiBold with
 * `ContentDialogTitleMargin` 0,0,0,12 and the surface is `SolidBackgroundFillColorBaseBrush`.
 *
 * The scrim is `SmokeFillColorDefaultBrush`, which the theme file references but generic.xaml
 * does not define; the token says so, and it is the one value here that is this library's.
 */
@customElement("winui-content-dialog")
export class WinUIContentDialog extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        position: fixed;
        inset: 0;
        display: grid;
        place-items: center;
        background: var(--winui-smoke);
        z-index: 50;
      }
      :host([hidden]) {
        display: none;
      }
      .surface {
        display: flex;
        flex-direction: column;
        min-width: 320px;
        max-width: 548px;
        padding: 24px;
        border: 1px solid var(--winui-card-stroke);
        border-radius: 8px;
        background: var(--winui-solid-base);
        color: var(--winui-text-primary);
        box-sizing: border-box;
      }
      .title {
        margin: 0 0 12px;
        font-size: 20px;
        line-height: 28px;
        font-weight: 600;
      }
      .content {
        overflow: auto;
      }
      .actions {
        display: flex;
        justify-content: flex-end;
        gap: 8px;
        margin-top: 24px;
      }
    `,
  ];

  @property() heading = "";
  @property({ type: Boolean, reflect: true }) override hidden = true;

  /** A dialog is a popup; it opens the way FlyoutBase opens one. */
  protected override updated(changed: Map<PropertyKey, unknown>) {
    super.updated(changed);
    if (!changed.has("hidden") || this.hidden) return;
    const surface = this.renderRoot.querySelector(".surface");
    if (surface) popupEnter(surface, "dialog");
  }

  protected override render() {
    return html`
      <div
        class="surface"
        part="surface"
        role="dialog"
        aria-modal="true"
        aria-label=${this.heading}
      >
        ${this.heading ? html`<h2 class="title">${this.heading}</h2>` : null}
        <div class="content" part="content"><slot></slot></div>
        <div class="actions" part="actions"><slot name="actions"></slot></div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-content-dialog": WinUIContentDialog;
  }
}
