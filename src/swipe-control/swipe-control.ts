import { css, html } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";

/**
 * `winui-swipe-control`: a row whose actions sit behind it. LeftItems and RightItems each
 * carry a SwipeMode, the way the framework's two SwipeItems properties do.
 *
 * SwipeControl.xaml keeps the row's metrics from the list (`ListViewItemMinHeight` 40 and
 * `ListViewItemMinWidth`) and slides the content over the action area. Reveal opens the
 * panel and pins it past half of `action-width` -- this library's value, the theme resources
 * do not publish an action width. Execute spreads its single item over the whole control and
 * paints it SwipeItemPreThresholdExecuteBackground until the drag passes
 * min(panel width - 1, c_ThresholdValue 100) (SwipeControl.cpp:21,1634), then
 * SwipeItemPostThresholdExecuteBackground; releasing past the threshold invokes the item,
 * and BehaviorOnInvoked Close or Auto closes the row while RemainOpen leaves it open
 * (SwipeControl.cpp:1063-1066).
 *
 * In Reveal the action area takes SwipeItemBackground, overridden by the explicit background
 * of the last left or the first right item (SwipeControl.cpp:1389-1439); the content itself
 * is never painted, so the page shows through it.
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
      .actions > winui-swipe-item,
      .actions ::slotted(winui-swipe-item) {
        height: 100%;
      }
      /* GetSwipeItemButton sizes an Execute item to the whole control (SwipeControl.cpp:1288-1291). */
      .actions[data-mode="execute"] > *,
      .actions[data-mode="execute"] ::slotted(winui-swipe-item) {
        width: 100%;
      }
      .content {
        position: relative;
        display: flex;
        align-items: center;
        height: 100%;
        min-height: 40px;
        /* ContentRoot fills the control and is never painted -- UpdateColorsIfRevealItems
           colors the action area (SwipeControl.cpp:1438) and UpdateColorsIfExecuteItem the
           stack panel (:1349), so the row shows the page through its content. */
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
  /** The mode of each side's SwipeItems; the framework default is Reveal. */
  @property({ reflect: true, attribute: "left-mode" }) leftMode: "reveal" | "execute" = "reveal";
  @property({ reflect: true, attribute: "right-mode" }) rightMode: "reveal" | "execute" = "reveal";
  @property({ type: Number, attribute: "action-width" }) actionWidth = 72;
  /** Signed content offset: positive opens the left side, negative the right. */
  @state() offset = 0;

  private modeOf(side: "left" | "right") {
    return side === "left" ? this.leftMode : this.rightMode;
  }

  private itemsOf(side: "left" | "right"): HTMLElement[] {
    const slotted = [...this.querySelectorAll<HTMLElement>(`[slot="${side}"]`)];
    return [...(side === "left" ? this.leftItems : this.rightItems), ...slotted];
  }

  private hasItems(side: "left" | "right") {
    return (
      (side === "left" ? this.leftItems.length : this.rightItems.length) > 0 ||
      this.querySelector(`[slot="${side}"], [slot="actions"]`) !== null
    );
  }

  protected override render() {
    return html`
      <div
        class="actions left"
        part="left-actions"
        data-mode=${this.leftMode}
        ?hidden=${this.offset <= 0 || !this.hasItems("left")}
        @click=${this.onAction}
      >
        ${this.leftItems}<slot name="left"></slot><slot name="actions"></slot>
      </div>
      <div
        class="actions right"
        part="right-actions"
        data-mode=${this.rightMode}
        ?hidden=${this.offset >= 0 || !this.hasItems("right")}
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
    this.style.setProperty("--swipe-offset", this.offset + "px");
    const left = this.renderRoot.querySelector<HTMLElement>(".actions.left");
    if (left) {
      left.style.width = this.leftMode === "execute" ? "" : this.actionWidth + "px";
    }
    this.paint();
  }

  /**
   * Writes the per-item and per-panel colors the framework computes in C++: the item fill
   * follows the mode and, in Execute, the threshold; the Reveal panel takes SwipeItemBackground
   * unless its governing item (the last left, the first right) carries an explicit one.
   */
  private paint() {
    /* Before the first layout offsetWidth is 0 and the threshold would go negative,
       painting the post-threshold accent at rest; an unlaid-out control stays pre-threshold. */
    const threshold = this.offsetWidth > 0 ? Math.min(this.offsetWidth - 1, 100) : Infinity;
    for (const side of ["left", "right"] as const) {
      const mode = this.modeOf(side);
      const items = this.itemsOf(side);
      const post = mode === "execute" && Math.abs(this.offset) > threshold;
      const fill =
        mode === "execute"
          ? post
            ? "var(--winui-accent)"
            : "var(--winui-control-fill-tertiary)"
          : "var(--winui-control-fill-tertiary)";
      const text =
        mode === "execute"
          ? post
            ? "var(--winui-text-on-accent)"
            : "var(--winui-control-strong-fill)"
          : "var(--winui-text-primary)";
      for (const item of items) {
        item.style.setProperty("--swipe-item-background", fill);
        item.style.setProperty("--swipe-item-foreground", text);
      }
      const panel = this.renderRoot.querySelector<HTMLElement>(`.actions.${side}`);
      if (!panel) continue;
      if (mode === "execute") {
        panel.style.background = fill;
        continue;
      }
      const governing = side === "left" ? items[items.length - 1] : items[0];
      const explicit =
        (governing as HTMLElement & { background?: string })?.background ||
        governing?.getAttribute("background") ||
        "";
      panel.style.background = explicit || "var(--winui-control-fill-tertiary)";
    }
  }

  private onAction = (event: Event) => {
    const item = (event.target as HTMLElement).closest(
      "winui-swipe-item, winui-button, button, winui-app-bar-button",
    );
    if (!item) return;
    const panel = (item as HTMLElement).closest(".actions");
    const side = panel?.classList.contains("left") ? "left" : "right";
    this.offset = 0;
    this.dispatchEvent(
      new CustomEvent("swipe-item-invoked", {
        detail: { item, side },
        bubbles: true,
        composed: true,
      }),
    );
  };

  private start = (event: PointerEvent) => {
    const content = event.currentTarget as HTMLElement;
    const originX = event.clientX;
    const startOffset = this.offset;
    try {
      content.setPointerCapture(event.pointerId);
    } catch {
      // A synthetic pointer has no capture; dragging still works without it.
    }
    /* An open panel keeps its side so a drag back over zero closes it; from rest the first
       significant movement picks the side, and a side without items never moves. Dragging
       from one open side straight into the other needs a second gesture -- the framework's
       interaction tracker allows one stroke, this port clamps at zero. */
    let side: "left" | "right" | null = startOffset > 0 ? "left" : startOffset < 0 ? "right" : null;
    const max = (s: "left" | "right") =>
      this.modeOf(s) === "execute" ? this.offsetWidth : this.actionWidth;

    const move = (next: PointerEvent) => {
      const delta = next.clientX - originX;
      if (!side) {
        if (delta > 3) side = "left";
        else if (delta < -3) side = "right";
        else return;
        if (!this.hasItems(side)) {
          side = null;
          return;
        }
      }
      const m = max(side);
      const lo = side === "left" ? 0 : -m;
      const hi = side === "left" ? m : 0;
      this.offset = Math.min(hi, Math.max(lo, startOffset + delta));
    };
    const up = () => {
      content.removeEventListener("pointermove", move);
      content.removeEventListener("pointerup", up);
      content.removeEventListener("pointercancel", up);
      if (side) {
        if (this.modeOf(side) === "execute") {
          const threshold = Math.min(this.offsetWidth - 1, 100);
          const item = this.itemsOf(side)[0];
          if (Math.abs(this.offset) > threshold && item) {
            this.dispatchEvent(
              new CustomEvent("swipe-item-invoked", {
                detail: { item, side },
                bubbles: true,
                composed: true,
              }),
            );
            if (
              (item as HTMLElement & { behaviorOnInvoked?: string }).behaviorOnInvoked !==
              "remain-open"
            ) {
              this.offset = 0;
            }
          } else {
            this.offset = 0;
          }
        } else {
          const open = Math.abs(this.offset) > this.actionWidth / 2;
          this.offset = open ? (side === "left" ? this.actionWidth : -this.actionWidth) : 0;
        }
      }
      this.dispatchEvent(
        new CustomEvent("swipe-change", {
          detail: { open: this.offset !== 0, side },
          bubbles: true,
          composed: true,
        }),
      );
    };
    content.addEventListener("pointermove", move);
    content.addEventListener("pointerup", up);
    content.addEventListener("pointercancel", up);
  };
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-swipe-control": WinUISwipeControl;
  }
}
