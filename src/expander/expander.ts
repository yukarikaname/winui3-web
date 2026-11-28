import { css, html } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup } from "../internal/icons.js";
import { animate } from "../motion/motion.js";

/**
 * `winui-expander`: a header that opens a content area.
 *
 * Expander_themeresources.xaml: `ExpanderMinHeight` 48, `ExpanderHeaderPadding` 16,0,0,0, a
 * 32px chevron button with `ExpanderChevronMargin` 20,0,8,0 holding a 12px glyph
 * (`ExpanderChevronDownGlyph` E70D, `ExpanderChevronUpGlyph` E70E), and
 * `ExpanderContentPadding` 16.
 *
 * The transition is the template's: opening slides the content from -contentHeight to 0 over
 * 333ms on cubic-bezier(0, 0, 0, 1); closing slides it the other way over 167ms on
 * cubic-bezier(1, 1, 0, 1) and collapses the content at 200ms.
 */
@customElement("winui-expander")
export class WinUIExpander extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        border: 1px solid var(--winui-card-stroke);
        border-radius: 4px;
        overflow: hidden;
      }
      .header {
        display: flex;
        align-items: center;
        min-height: 48px;
        padding: 0 0 0 16px;
        border: 0;
        border-radius: 4px;
        background: var(--winui-expander-header, var(--winui-control-fill-default));
        color: var(--winui-text-primary);
        font: inherit;
        text-align: start;
        cursor: default;
        width: 100%;
      }
      .header:hover {
        background: var(--winui-control-fill-secondary);
      }
      .label {
        flex: 1;
      }
      .chevron {
        display: grid;
        place-items: center;
        width: 32px;
        height: 32px;
        margin: 0 8px 0 20px;
        font-size: 12px;
        transition: transform var(--winui-duration-faster) var(--winui-ease-standard);
      }
      :host([expanded]) .chevron {
        transform: rotate(180deg);
      }
      .content {
        padding: 16px;
        border-top: 1px solid var(--winui-card-stroke);
        background: var(--winui-expander-content, transparent);
      }
      .content[hidden] {
        display: none;
      }
    `,
  ];

  @property({ reflect: true }) heading = "";
  @property({ type: Boolean, reflect: true }) expanded = false;

  protected override render() {
    return html`
      <button class="header" part="header" aria-expanded=${this.expanded} @click=${this.toggle}>
        <span class="label">${this.heading}<slot name="header"></slot></span>
        <span class="chevron icon" aria-hidden="true"
          >${unsafeSVG(iconMarkup("chevron-down"))}</span
        >
      </button>
      <div class="content" part="content" ?hidden=${!this.expanded}><slot></slot></div>
    `;
  }

  protected override updated(changed: Map<string, unknown>) {
    if (!changed.has("expanded")) return;
    const before = changed.get("expanded");
    // The first render has no previous value to animate from, and a no-op change still
    // reaches this branch; only a real transition plays the template's storyboard.
    if (before === undefined || before === this.expanded) return;
    const content = this.renderRoot.querySelector<HTMLElement>(".content");
    if (!content) return;

    if (this.expanded) {
      const height = content.getBoundingClientRect().height;
      animate(
        content,
        [{ transform: "translateY(" + -height + "px)" }, { transform: "translateY(0)" }],
        { duration: 333, easing: "cubic-bezier(0, 0, 0, 1)", fill: "both" },
        "content",
      );
      return;
    }

    const height = content.getBoundingClientRect().height;
    const closing = animate(
      content,
      [{ transform: "translateY(0)" }, { transform: "translateY(" + height + "px)" }],
      { duration: 167, easing: "cubic-bezier(1, 1, 0, 1)", fill: "both" },
      "content",
    );
    // The template collapses the content at 0:0:0.2, after the 167ms slide.
    const collapse = () => {
      content.hidden = true;
      for (const running of content.getAnimations()) running.cancel();
    };
    setTimeout(collapse, 200);
    if (!closing) collapse();
  }

  private toggle() {
    this.expanded = !this.expanded;
    this.dispatchEvent(
      new CustomEvent("expanded", { detail: this.expanded, bubbles: true, composed: true }),
    );
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-expander": WinUIExpander;
  }
}
