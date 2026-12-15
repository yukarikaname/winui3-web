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
        display: flex;
        flex-direction: column;
        border: 1px solid var(--winui-card-stroke);
        border-radius: 4px;
        overflow: hidden;
      }
      /* ExpandDirection=Up moves the header to the second row; the template keeps the tree
         order and only sets Grid.Row, so the content still comes first in the DOM. */
      :host([expand-direction="up" i]) {
        flex-direction: column-reverse;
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
      /* ExpanderHeaderBackground stays CardBackgroundFillColorDefault in every state; the
         PointerOver/Pressed storyboards only tint the chevron box. */
      .header:hover .chevron {
        background: var(--winui-subtle-fill-secondary);
      }
      .header:active .chevron {
        background: var(--winui-subtle-fill-tertiary);
      }
      .label {
        display: grid;
        flex: 1;
        justify-items: stretch;
      }
      .chevron {
        display: grid;
        place-items: center;
        width: 32px;
        height: 32px;
        margin: 0 8px 0 20px;
        border-radius: 4px;
        font-size: 12px;
        transition:
          transform var(--winui-duration-faster) var(--winui-ease-standard),
          background var(--winui-duration-faster) var(--winui-ease-standard);
      }
      :host([expanded]) .chevron {
        transform: rotate(180deg);
      }
      /* ExpandUp swaps ExpanderChevronDownGlyph for ExpanderChevronUpGlyph. */
      :host([expand-direction="up" i]) .chevron {
        transform: rotate(180deg);
      }
      :host([expand-direction="up" i][expanded]) .chevron {
        transform: none;
      }
      /* ExpandDown: header keeps its top corners; ExpandUp the opposite. */
      :host([expanded]) .header {
        border-radius: 4px 4px 0 0;
      }
      :host([expand-direction="up" i][expanded]) .header {
        border-radius: 0 0 4px 4px;
      }
      .content {
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        min-height: 48px;
        padding: 16px;
        /* ExpanderContentDownBorderThickness is 1,0,1,1: the header draws the shared edge. */
        border-top: 1px solid var(--winui-card-stroke);
        background: var(--winui-expander-content, transparent);
      }
      :host([horizontal-content-alignment="center" i]) .content {
        align-items: center;
      }
      :host([horizontal-content-alignment="right" i]) .content {
        align-items: flex-end;
      }
      :host([horizontal-content-alignment="stretch" i]) .content {
        align-items: stretch;
      }
      :host([expanded]) .content {
        border-radius: 0 0 4px 4px;
      }
      :host([expand-direction="up" i]) .content {
        border-top: 0;
        border-bottom: 1px solid var(--winui-card-stroke);
      }
      :host([expand-direction="up" i][expanded]) .content {
        border-radius: 4px 4px 0 0;
      }
      .content[hidden] {
        display: none;
      }
    `,
  ];

  @property({ reflect: true }) heading = "";
  @property({
    type: Boolean,
    attribute: "is-expanded",
    converter: { fromAttribute: (value) => value !== null && value !== "false" },
  })
  get isExpanded() {
    return this.expanded;
  }
  set isExpanded(value: boolean) {
    this.expanded = value;
  }
  @property({ type: Boolean, reflect: true }) expanded = false;
  /** Expander.HorizontalContentAlignment applies to Content, not Header. */
  @property({ attribute: "horizontal-content-alignment", reflect: true })
  horizontalContentAlignment = "Left";
  /** ExpandDirection: Down (content below) or Up (content above). */
  @property({ attribute: "expand-direction" }) expandDirection = "Down";

  protected override render() {
    return html`
      <button class="header" part="header" aria-expanded=${this.expanded} @click=${this.toggle}>
        <span class="label">${this.heading}<slot name="header"></slot></span>
        <span class="chevron icon" aria-hidden="true">${unsafeSVG(iconMarkup("ChevronDown"))}</span>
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

    // ExpandUp uses TemplateSettings.ContentHeight where ExpandDown uses its negative.
    const sign = this.expandDirection.toLowerCase() === "up" ? 1 : -1;
    if (this.expanded) {
      const height = content.getBoundingClientRect().height;
      animate(
        content,
        [{ transform: "translateY(" + sign * height + "px)" }, { transform: "translateY(0)" }],
        { duration: 333, easing: "cubic-bezier(0, 0, 0, 1)", fill: "both" },
        "content",
      );
      return;
    }

    const height = content.getBoundingClientRect().height;
    const closing = animate(
      content,
      [{ transform: "translateY(0)" }, { transform: "translateY(" + -sign * height + "px)" }],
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
