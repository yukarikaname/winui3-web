import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import {
  characterSpacing,
  fontStyle,
  fontWeight,
  fontSize,
  headingLevel,
  textAlign,
  textWrap,
} from "../internal/text.js";

export type TextSize =
  | "caption"
  | "body"
  | "body-strong"
  | "body-large"
  | "subtitle"
  | "title"
  | "title-large"
  | "display";

/**
 * `winui-text-block`: a run of text on the WinUI type ramp.
 *
 * The ramp is in TextBlock_themeresources.xaml: Caption 12, Body 14, BodyStrong 14, BodyLarge 18,
 * Subtitle 20, Title 28, TitleLarge 40, Display 68. The sample pages also set the text properties
 * directly (CharacterSpacing is 1/1000 em, FontSize is px, TextAlignment and TextWrapping are
 * enums), so those are applied as inline styles in `updated`.
 */
@customElement("winui-text-block")
export class WinUITextBlock extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        font-size: var(--text-size, var(--winui-text-body, 14px));
        line-height: var(--text-leading, var(--winui-leading-body, 20px));
        font-weight: var(--text-weight, 600);
        white-space: var(--text-wrap, normal);
      }
      :host([size="caption"]) {
        --text-size: var(--winui-text-caption, 12px);
        --text-leading: var(--winui-leading-caption, 16px);
        --text-weight: 400;
      }
      :host([size="body"]) {
        --text-weight: 400;
      }
      :host([size="body-strong"]) {
        --text-weight: 600;
      }
      :host([size="body-large"]) {
        --text-size: var(--winui-text-body-large, 18px);
        --text-leading: var(--winui-leading-body-large, 24px);
        --text-weight: 400;
      }
      :host([size="subtitle"]) {
        --text-size: var(--winui-text-subtitle, 20px);
        --text-leading: var(--winui-leading-subtitle, 28px);
      }
      :host([size="title"]) {
        --text-size: var(--winui-text-title, 28px);
        --text-leading: var(--winui-leading-title, 36px);
      }
      :host([size="title-large"]) {
        --text-size: var(--winui-text-title-large, 40px);
        --text-leading: var(--winui-leading-title-large, 52px);
      }
      :host([size="display"]) {
        --text-size: var(--winui-text-display, 68px);
        --text-leading: var(--winui-leading-display, 92px);
      }
      :host([color="secondary"]) {
        color: var(--winui-text-secondary);
      }
      :host([color="disabled"]) {
        color: var(--winui-text-disabled);
      }
      :host([wrap="false"]) {
        --text-wrap: nowrap;
      }
      :host::selection {
        background: var(--winui-selection, Highlight);
      }
    `,
  ];

  @property({ reflect: true }) size: TextSize = "body";
  @property({ reflect: true }) color = "primary";
  @property({ reflect: true }) wrap = "true";
  /** CharacterSpacing is in 1/1000 em, as in XAML. */
  @property({ attribute: "character-spacing", reflect: true }) characterSpacing = "";
  @property({ attribute: "font-family", reflect: true }) fontFamily = "";
  @property({ attribute: "font-size", reflect: true }) fontSize = "";
  @property({ attribute: "font-style", reflect: true }) fontStyle = "";
  @property({ attribute: "font-weight", reflect: true }) fontWeight = "";
  /** AutomationHeadingLevel: 0 is none, 1..9 set role=heading and aria-level. */
  @property({ attribute: "heading-level", reflect: true }) headingLevel = "";
  /** The sample's Inlines become the slot content; the property keeps the name readable. */
  @property() inlines = "";
  @property({ attribute: "is-text-selection-enabled", type: Boolean, reflect: true })
  isTextSelectionEnabled = false;
  @property({ attribute: "selection-highlight-color", reflect: true })
  selectionHighlightColor = "";
  @property({ attribute: "text-alignment", reflect: true }) textAlignment = "";
  @property({ attribute: "text-wrapping", reflect: true }) textWrapping = "";

  protected override render() {
    return html`<slot></slot>`;
  }

  protected override updated() {
    const style = this.style;
    style.letterSpacing = this.characterSpacing ? characterSpacing(this.characterSpacing) : "";
    style.fontFamily = this.fontFamily;
    style.fontSize = this.fontSize ? fontSize(this.fontSize) : "";
    /* A XAML TextBlock carrying FontSize and no LineHeight uses the font's
       natural line spacing. A body-sized block with an explicit FontSize
       would otherwise keep the 20px body leading and crowd the glyphs --
       the ParallaxView list header at 28px clipped its own descenders.
       The named size presets carry their own leading and keep it. */
    style.lineHeight = this.fontSize && this.size === "body" ? "normal" : "";
    style.fontStyle = this.fontStyle ? fontStyle(this.fontStyle) : "";
    style.fontWeight = this.fontWeight ? fontWeight(this.fontWeight) : "";
    style.textAlign = this.textAlignment ? textAlign(this.textAlignment) : "";
    if (this.textWrapping) style.whiteSpace = textWrap(this.textWrapping);
    else style.whiteSpace = this.wrap === "false" ? "nowrap" : "";
    style.userSelect = this.isTextSelectionEnabled ? "text" : "";
    if (this.selectionHighlightColor) {
      style.setProperty("--winui-selection", this.selectionHighlightColor);
    } else {
      style.removeProperty("--winui-selection");
    }

    const level = headingLevel(this.headingLevel);
    if (level >= 1 && level <= 9) {
      this.setAttribute("role", "heading");
      this.setAttribute("aria-level", String(level));
    } else if (this.hasAttribute("aria-level")) {
      this.removeAttribute("role");
      this.removeAttribute("aria-level");
    }
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-text-block": WinUITextBlock;
  }
}
