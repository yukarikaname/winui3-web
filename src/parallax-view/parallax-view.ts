import { css, html } from "lit";
import { customElement, property } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";

const trueUnlessFalse = {
  fromAttribute: (value: string | null) => value === null || value !== "false",
  toAttribute: (value: boolean) => String(value),
};

/** ParallaxView.cpp UpdateExpressionAnimation, with DOM scroll offsets in pixels. */
function parallaxOffset(
  scroll: number,
  range: number,
  shift: number,
  ratio: number,
  clamped: boolean,
) {
  const x = Math.max(0, scroll);
  const maxRatio = Math.max(0, ratio);
  if (shift > 0) {
    if (x <= 0) return 0;
    if (clamped && x >= range) return -Math.min(maxRatio * range, shift);
    if (range === 0) return 0;
    return -Math.min(maxRatio, shift / range) * x;
  }
  if (shift < 0) {
    if (x <= 0) return clamped ? -Math.min(maxRatio * range, -shift) : 0;
    if (range === 0) return 0;
    const end = clamped ? 0 : 0;
    if (clamped && x >= range) return end;
    return Math.min(maxRatio, shift / -range) * (x - range);
  }
  return 0;
}

/** `winui-parallax-view`: the Gallery's source-driven vertical or horizontal parallax. */
@customElement("winui-parallax-view")
export class WinUIParallaxView extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        position: relative;
        height: 100%;
        min-height: 0;
        overflow: hidden;
      }
      .parallax-child {
        display: block;
        position: relative;
      }
      ::slotted(*) {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: contain;
      }
    `,
  ];

  @property({ type: Number, attribute: "horizontal-shift" }) horizontalShift = 0;
  @property({ type: Number, attribute: "vertical-shift" }) verticalShift = 0;
  @property({ type: Number, attribute: "max-horizontal-shift-ratio" })
  maxHorizontalShiftRatio = 1;
  @property({ type: Number, attribute: "max-vertical-shift-ratio" })
  maxVerticalShiftRatio = 1;
  @property({ attribute: "is-horizontal-shift-clamped", converter: trueUnlessFalse })
  isHorizontalShiftClamped = true;
  @property({ attribute: "is-vertical-shift-clamped", converter: trueUnlessFalse })
  isVerticalShiftClamped = true;
  @property({ attribute: false }) source: HTMLElement | null = null;

  protected override render() {
    return html`<div class="parallax-child"><slot></slot></div>`;
  }

  private listening: Element | null = null;
  private resizeObserver?: ResizeObserver;
  private mutationObserver?: MutationObserver;

  protected override firstUpdated() {
    this.observeSource();
    this.refresh();
  }

  protected override updated() {
    this.observeSource();
    this.refresh();
  }

  override disconnectedCallback() {
    this.listening?.removeEventListener("scroll", this.refresh);
    this.listening = null;
    this.resizeObserver?.disconnect();
    this.mutationObserver?.disconnect();
    super.disconnectedCallback();
  }

  private scrollTarget(): Element | null {
    if (this.source?.tagName === "WINUI-LIST-VIEW") {
      return this.source.shadowRoot?.querySelector(".items") ?? this.source;
    }
    return this.source;
  }

  private observeSource() {
    this.resizeObserver?.disconnect();
    this.mutationObserver?.disconnect();
    if (this.source) {
      this.resizeObserver = new ResizeObserver(this.refresh);
      this.resizeObserver.observe(this.source);
      this.mutationObserver = new MutationObserver(this.refresh);
      this.mutationObserver.observe(this.source, { childList: true, subtree: true });
    }
  }

  private refresh = () => {
    const target = this.scrollTarget();
    if (target !== this.listening) {
      this.listening?.removeEventListener("scroll", this.refresh);
      this.listening = target;
      this.listening?.addEventListener("scroll", this.refresh, { passive: true });
    }
    const child = this.renderRoot.querySelector<HTMLElement>(".parallax-child");
    if (!child) return;
    // ArrangeOverride gives the child at least abs(Shift) extra size and clips the host.
    child.style.width = `calc(100% + ${Math.abs(this.horizontalShift)}px)`;
    child.style.height = `calc(100% + ${Math.abs(this.verticalShift)}px)`;
    if (!target) {
      child.style.transform = "translate(0px, 0px)";
      return;
    }
    const horizontalRange = Math.max(0, target.scrollWidth - target.clientWidth);
    const verticalRange = Math.max(0, target.scrollHeight - target.clientHeight);
    const x = parallaxOffset(
      target.scrollLeft,
      horizontalRange,
      this.horizontalShift,
      this.maxHorizontalShiftRatio,
      this.isHorizontalShiftClamped,
    );
    const y = parallaxOffset(
      target.scrollTop,
      verticalRange,
      this.verticalShift,
      this.maxVerticalShiftRatio,
      this.isVerticalShiftClamped,
    );
    child.style.transform = `translate(${x}px, ${y}px)`;
  };
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-parallax-view": WinUIParallaxView;
  }
}
