import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup, iconNameForGlyph } from "../internal/icons.js";
import { onChildrenChange } from "../internal/children.js";
import type { InkTool, WinUIInkCanvas } from "./ink-canvas.js";

interface ToolDescription {
  tool: InkTool;
  label: string;
  glyph: string;
}

/** Shared 36x36 InkToolbarCommonButtonStyle and its selected subtle fill. */
export class WinUIInkToolbarToolButton extends WinUIElement {
  static description: ToolDescription;
  static override styles = [
    resetStyles,
    css`
      :host {
        display: inline-flex;
      }
      button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 36px;
        height: 36px;
        padding: 0;
        border: 0;
        border-radius: 4px;
        background: transparent;
        color: var(--winui-text-primary);
        font-family: "Segoe Fluent Icons", "Segoe MDL2 Assets";
        font-size: 16px;
      }
      button:hover {
        background: var(--winui-subtle-fill-secondary);
      }
      button:active {
        background: var(--winui-subtle-fill-tertiary);
      }
      :host([selected]) button {
        background: var(--winui-subtle-fill-secondary);
      }
      button:focus-visible {
        outline: 2px solid var(--winui-text-primary);
        outline-offset: 1px;
      }
      .icon svg {
        width: 1em;
        height: 1em;
        fill: currentColor;
      }
    `,
  ];

  @property({ type: Boolean, reflect: true }) selected = false;

  get tool(): InkTool {
    return (this.constructor as typeof WinUIInkToolbarToolButton).description.tool;
  }

  protected override render() {
    const description = (this.constructor as typeof WinUIInkToolbarToolButton).description;
    const name = iconNameForGlyph(description.glyph);
    const icon = iconMarkup(name);
    return html`<button
      type="button"
      aria-label=${this.getAttribute("aria-label") ?? description.label}
      aria-pressed=${String(this.selected)}
      @click=${() => {
        this.dispatchEvent(
          new CustomEvent("ink-tool-select", { detail: this, bubbles: true, composed: true }),
        );
      }}
    >
      ${
        icon
          ? html`<span class="icon" aria-hidden="true">${unsafeSVG(icon)}</span>`
          : html`<span aria-hidden="true">${description.glyph}</span>`
      }
    </button>`;
  }
}

/** Ballpoint pen tool with the source SelectedStrokeWidth of 2px. */
@customElement("winui-ink-toolbar-ballpoint-pen-button")
export class WinUIInkToolbarBallpointPenButton extends WinUIInkToolbarToolButton {
  static override description = {
    tool: "BallpointPen",
    label: "Ballpoint pen",
    glyph: "\uE76D",
  } as const;
}

/** Pencil tool with the source SelectedStrokeWidth of 4px. */
@customElement("winui-ink-toolbar-pencil-button")
export class WinUIInkToolbarPencilButton extends WinUIInkToolbarToolButton {
  static override description = { tool: "Pencil", label: "Pencil", glyph: "\uED63" } as const;
}

/** Highlighter tool with the source 36px translucent stroke. */
@customElement("winui-ink-toolbar-highlighter-button")
export class WinUIInkToolbarHighlighterButton extends WinUIInkToolbarToolButton {
  static override description = {
    tool: "Highlighter",
    label: "Highlighter",
    glyph: "\uE7E6",
  } as const;
}

/** Whole-stroke eraser tool with the source InkToolbar button presentation. */
@customElement("winui-ink-toolbar-eraser-button")
export class WinUIInkToolbarEraserButton extends WinUIInkToolbarToolButton {
  static override description = { tool: "Eraser", label: "Eraser", glyph: "\uED60" } as const;
}

/**
 * `winui-ink-toolbar`: tool selection and its TargetInkCanvas drawing attributes.
 *
 * InkToolbar.xaml uses SelectedStrokeWidth 2 for BallpointPen, 4 for Pencil and 36 for
 * Highlighter. Selection is exposed as ActiveToolChanged so the Gallery's ComboBox follows
 * either the buttons or the options without a second source of truth.
 */
@customElement("winui-ink-toolbar")
export class WinUIInkToolbar extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: flex;
        align-items: center;
        min-height: 36px;
      }
    `,
  ];

  @property({ attribute: false }) targetInkCanvas: WinUIInkCanvas | null = null;
  @property({ attribute: false }) activeTool: WinUIInkToolbarToolButton | null = null;
  @property({ attribute: "button-flyout-placement", reflect: true })
  buttonFlyoutPlacement = "Auto";
  private syncedTool: WinUIInkToolbarToolButton | null = null;

  private get buttons(): WinUIInkToolbarToolButton[] {
    return [
      ...this.querySelectorAll<WinUIInkToolbarToolButton>(
        ":scope > winui-ink-toolbar-ballpoint-pen-button, :scope > winui-ink-toolbar-pencil-button, :scope > winui-ink-toolbar-highlighter-button, :scope > winui-ink-toolbar-eraser-button",
      ),
    ];
  }

  protected override firstUpdated() {
    this.addEventListener("ink-tool-select", (event) => {
      this.activeTool = (event as CustomEvent<WinUIInkToolbarToolButton>).detail;
    });
    onChildrenChange(this, () => this.sync());
    this.sync();
  }

  protected override updated() {
    this.sync();
  }

  private sync() {
    if (!this.activeTool || !this.buttons.includes(this.activeTool)) {
      this.activeTool = this.buttons[0] ?? null;
    }
    const active = this.activeTool;
    for (const button of this.buttons) button.selected = button === active;
    if (this.targetInkCanvas && active) {
      this.targetInkCanvas.tool = active.tool;
      if (active.tool === "Highlighter") {
        this.targetInkCanvas.color = "yellow";
        this.targetInkCanvas.strokeWidth = 36;
      } else {
        this.targetInkCanvas.color = "black";
        this.targetInkCanvas.strokeWidth = active.tool === "Pencil" ? 4 : 2;
      }
    }
    if (this.syncedTool !== active) {
      this.syncedTool = active;
      this.dispatchEvent(
        new CustomEvent("active-tool-changed", { detail: active, bubbles: true, composed: true }),
      );
    }
  }

  protected override render() {
    return html`<slot></slot>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-ink-toolbar": WinUIInkToolbar;
    "winui-ink-toolbar-ballpoint-pen-button": WinUIInkToolbarBallpointPenButton;
    "winui-ink-toolbar-pencil-button": WinUIInkToolbarPencilButton;
    "winui-ink-toolbar-highlighter-button": WinUIInkToolbarHighlighterButton;
    "winui-ink-toolbar-eraser-button": WinUIInkToolbarEraserButton;
  }
}
