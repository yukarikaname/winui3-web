import { css, html, nothing } from "lit";
import { unsafeSVG } from "lit/directives/unsafe-svg.js";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";
import { iconMarkup, iconNameForGlyph } from "../internal/icons.js";

/**
 * `winui-swipe-item`: one action of a `winui-swipe-control`, rendered the way the
 * framework renders a SwipeItem -- as an AppBarButton in SwipeItemStyle.
 *
 * SwipeItemStyle: MinWidth 68, the icon in a 16px-high box (Viewbox MaxHeight 16) with the
 * label 2px below it, the label at 12px, and the content grid inset 4,4,4,2
 * (SwipeControl_themeresources.xaml:32-64). GetSwipeItemButton gives every item the
 * control's full height, and a full width in Execute mode (SwipeControl.cpp:1288-1291);
 * the control's panel supplies those.
 *
 * Colours arrive through two inherited variables the control writes per side and per
 * state, so an item without an explicit Background/Foreground takes the mode's default:
 * Reveal paints SwipeItemBackground/Foreground, Execute paints the pre- or post-threshold
 * pair (SwipeControl.cpp:1270-1285). An explicit colour wins through --effective-*, and a
 * pressed item always takes SwipeItemBackgroundPressed -- the Pressed visual state setter
 * overrides the template binding whatever the item carries
 * (SwipeControl_themeresources.xaml:50-53).
 */
@customElement("winui-swipe-item")
export class WinUISwipeItem extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        min-width: 68px;
        background: var(--effective-background, var(--swipe-item-background, transparent));
        color: var(--effective-foreground, var(--swipe-item-foreground, var(--winui-text-primary)));
        cursor: default;
        user-select: none;
        -webkit-user-select: none;
      }
      :host([pressed]) {
        background: var(--winui-control-alt-fill-quarternary);
      }
      .root {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        height: 100%;
        margin: 4px 4px 4px 2px;
      }
      .icon {
        display: flex;
        align-items: center;
        justify-content: center;
        height: 16px;
        margin-bottom: 2px;
      }
      .icon svg,
      .icon img {
        width: 16px;
        height: 16px;
      }
      .label {
        font-size: 12px;
        line-height: 16px;
        text-align: center;
      }
    `,
  ];

  /** The item's label; SwipeItem.Text lands on the AppBarButton's Label. */
  @property() text = "";
  /** A FontIconSource glyph as its code point character, resolved through the icon set. */
  @property({ attribute: "icon-glyph" }) iconGlyph = "";
  /** A BitmapIconSource URL or inline SVG markup; inline keeps currentColor alive. */
  @property() icon = "";
  /** SwipeItem.Background: an explicit brush overrides the mode's default fill. */
  @property() background = "";
  /** SwipeItem.Foreground: an explicit brush overrides the mode's default text colour. */
  @property() foreground = "";
  /** SwipeItem.BehaviorOnInvoked; Auto behaves as Close (SwipeControl.idl:11-16). */
  @property({ attribute: "behavior-on-invoked" }) behaviorOnInvoked = "auto";

  protected override updated() {
    if (this.background) this.style.setProperty("--effective-background", this.background);
    else this.style.removeProperty("--effective-background");
    if (this.foreground) this.style.setProperty("--effective-foreground", this.foreground);
    else this.style.removeProperty("--effective-foreground");
  }

  private readonly press = (event: PointerEvent) => {
    const down = event.type === "pointerdown";
    if (down) {
      try {
        (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
      } catch {
        // A synthetic pointer has no capture; the pressed state still shows.
      }
    }
    this.toggleAttribute("pressed", down);
  };

  protected override render() {
    let icon: unknown = nothing;
    if (this.icon) {
      icon = this.icon.trimStart().startsWith("<svg")
        ? unsafeSVG(this.icon)
        : html`<img src=${this.icon} alt="" draggable="false" />`;
    } else if (this.iconGlyph) {
      const name = iconNameForGlyph(this.iconGlyph);
      if (name) icon = unsafeSVG(iconMarkup(name));
    }
    return html`
      <div
        class="root"
        @pointerdown=${this.press}
        @pointerup=${this.press}
        @pointercancel=${this.press}
        @pointerleave=${this.press}
      >
        <div class="icon" aria-hidden="true">${icon}</div>
        <div class="label">${this.text}</div>
      </div>
    `;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-swipe-item": WinUISwipeItem;
  }
}
