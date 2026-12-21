import { css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";

/**
 * `winui-swipe-control`: a row whose actions sit behind it.
 *
 * SwipeControl.xaml keeps the row's metrics from the list (`ListViewItemMinHeight` 40 and
 * `ListViewItemMinWidth`) and slides the content over the action panel. The theme resources do
 * not publish the action width, so it is the `action-width` attribute here and 72 is this
 * library's value; dragging past half of it pins the panel open.
 */
@customElement("winui-swipe-control")
export class WinUISwipeControl extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        position: relative;
        display: block;
        min-height: 40px;
        overflow: hidden;
      }
      .actions {
        position: absolute;
        inset: 0;
        display: flex;
        justify-content: flex-end;
      }
      .actions.left {
        justify-content: flex-start;
      }
      .content {
        position: relative;
        min-height: 40px;
        /* SwipeItemBackground is ControlFillColorTertiaryBrush
           (SwipeControl_themeresources.xaml:5), the translucent fill the row slides over. */
        background: var(--winui-control-fill-tertiary);
        transform: translateX(var(--swipe-offset, 0px));
        touch-action: pan-y;
      }
      .actions[hidden] {
        display: none;
      }
    `,
  ];

  @property({ attribute: false }) leftItems: HTMLElement[] = [];
  @property({ attribute: false }) rightItems: HTMLElement[] = [];
  /** Which edge the actions come from. */
  @property({ reflect: true }) side: "left" | "right" = "right";
  @property({ type: Number, attribute: "action-width" }) actionWidth = 72;
  @state() private offset = 0;

  private hasItems(side: "left" | "right") {
    return side === "left"
      ? this.leftItems.length > 0 || this.querySelector('[slot="left"], [slot="actions"]') !== null
      : this.rightItems.length > 0 ||
          this.querySelector('[slot="right"], [slot="actions"]') !== null;
  }

  protected override render() {
    const open = this.offset !== 0;
    return html`
      <div
        class="actions left"
        part="left-actions"
        ?hidden=${!open || this.side !== "left"}
        @click=${this.onAction}
      >
        ${this.leftItems}<slot name="left"></slot><slot name="actions"></slot>
      </div>
      <div
        class="actions right"
        part="right-actions"
        ?hidden=${!open || this.side !== "right"}
        @click=${this.onAction}
      >
        ${this.rightItems}<slot name="right"></slot><slot name="actions"></slot>
      </div>
      <div class="content" part="content" @pointerdown=${this.start}>
        <slot></slot>
      </div>
    `;
  }

  protected override updated() {
    const sign = this.side === "right" ? -1 : 1;
    this.style.setProperty("--swipe-offset", this.offset * sign + "px");
    const actions = this.renderRoot.querySelector<HTMLElement>(".actions");
    if (actions) actions.style.width = this.actionWidth + "px";
  }

  private onAction = (event: Event) => {
    const item = (event.target as HTMLElement).closest(
      "winui-button, button, winui-app-bar-button",
    );
    if (!item) return;
    this.offset = 0;
    this.dispatchEvent(
      new CustomEvent("swipe-item-invoked", {
        detail: { item, side: this.side },
        bubbles: true,
        composed: true,
      }),
    );
  };

  private start = (event: PointerEvent) => {
    if (!this.hasItems(this.side)) return;
    const content = event.currentTarget as HTMLElement;
    const originX = event.clientX;
    const startOffset = this.offset;
    try {
      content.setPointerCapture(event.pointerId);
    } catch {
      // A synthetic pointer has no capture; dragging still works without it.
    }

    const move = (next: PointerEvent) => {
      const delta = next.clientX - originX;
      const signed = this.side === "right" ? Math.min(0, delta) : Math.max(0, delta);
      this.offset = Math.min(this.actionWidth, Math.max(0, startOffset + Math.abs(signed)));
    };
    const up = () => {
      content.removeEventListener("pointermove", move);
      content.removeEventListener("pointerup", up);
      const open = this.offset > this.actionWidth / 2;
      this.offset = open ? this.actionWidth : 0;
      this.dispatchEvent(
        new CustomEvent("swipe-change", { detail: open, bubbles: true, composed: true }),
      );
    };
    content.addEventListener("pointermove", move);
    content.addEventListener("pointerup", up);
  };
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-swipe-control": WinUISwipeControl;
  }
}
