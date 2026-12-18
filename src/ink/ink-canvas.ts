import { css, html, svg } from "lit";
import { customElement, property, state } from "lit/decorators.js";
import { WinUIElement, resetStyles } from "../internal/base.js";

export type InkTool = "BallpointPen" | "Pencil" | "Highlighter" | "Eraser";
export interface InkPoint {
  x: number;
  y: number;
  pressure: number;
}
export interface InkStroke {
  id: number;
  tool: Exclude<InkTool, "Eraser">;
  color: string;
  size: number;
  points: InkPoint[];
}

function pointSegmentDistance(point: InkPoint, start: InkPoint, end: InkPoint): number {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  if (dx === 0 && dy === 0) return Math.hypot(point.x - start.x, point.y - start.y);
  const t = Math.max(
    0,
    Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / (dx * dx + dy * dy)),
  );
  return Math.hypot(point.x - (start.x + t * dx), point.y - (start.y + t * dy));
}

function pathData(stroke: InkStroke): string {
  return stroke.points.map((point, index) => `${index ? "L" : "M"}${point.x},${point.y}`).join(" ");
}

/**
 * `winui-ink-canvas`: pointer input and inspectable vector ink strokes.
 *
 * The stroke list is the web equivalent of InkPresenter.StrokeContainer: each committed path
 * keeps its tool, color, size and pressure samples. Save/restore deliberately uses an in-memory
 * snapshot of that list, not Microsoft's ISF stream format; no ISF interoperability is claimed.
 * InputDeviceTypes and IsInputEnabled gate input before pointer capture. Eraser removes a whole
 * stroke within its hit radius, matching InkToolbarEraserButton's default Stroke eraser.
 */
@customElement("winui-ink-canvas")
export class WinUIInkCanvas extends WinUIElement {
  static override styles = [
    resetStyles,
    css`
      :host {
        display: block;
        position: relative;
        width: 100%;
        height: 100%;
        min-height: 120px;
        overflow: hidden;
        touch-action: none;
        user-select: none;
      }
      svg {
        display: block;
        width: 100%;
        height: 100%;
        cursor: crosshair;
      }
      :host(:not([is-input-enabled])) svg {
        cursor: default;
      }
      path {
        fill: none;
        stroke-linecap: round;
        stroke-linejoin: round;
      }
    `,
  ];

  @property({ type: Boolean, attribute: "is-input-enabled", reflect: true })
  isInputEnabled = true;
  @property({ attribute: "input-device-types" }) inputDeviceTypes = "Pen Mouse Touch";
  @property() tool: InkTool = "BallpointPen";
  @property() color = "black";
  @property({ type: Number, attribute: "stroke-width" }) strokeWidth = 2;
  @property({ type: Number, attribute: "eraser-width" }) eraserWidth = 24;

  @state() private strokes: InkStroke[] = [];
  @state() private active: InkStroke | null = null;
  private pointerId: number | null = null;
  private nextId = 1;
  private resizeObserver?: ResizeObserver;

  protected override firstUpdated() {
    const svg = this.renderRoot.querySelector("svg")!;
    this.resizeObserver = new ResizeObserver(() => {
      svg.setAttribute("viewBox", `0 0 ${this.clientWidth} ${this.clientHeight}`);
    });
    this.resizeObserver.observe(this);
  }

  override disconnectedCallback() {
    this.resizeObserver?.disconnect();
    this.pointerId = null;
    this.active = null;
    super.disconnectedCallback();
  }

  /** InkPresenter.StrokeContainer.GetStrokes returns independent stroke data. */
  getStrokes(): InkStroke[] {
    return structuredClone(this.strokes);
  }

  clear() {
    if (!this.strokes.length) return;
    this.strokes = [];
    this.dispatchEvent(new Event("strokes-erased"));
  }

  /** The Gallery's save operation snapshots committed strokes, not the in-progress pointer. */
  save(): InkStroke[] {
    return this.getStrokes();
  }

  loadStrokes(strokes: InkStroke[]) {
    this.strokes = structuredClone(strokes);
    this.nextId = Math.max(0, ...this.strokes.map((stroke) => stroke.id)) + 1;
    this.dispatchEvent(new Event("strokes-collected"));
  }

  private accepts(event: PointerEvent): boolean {
    if (!this.isInputEnabled || !event.isPrimary || event.button !== 0) return false;
    const devices = this.inputDeviceTypes.toLowerCase().split(/[ ,|]+/);
    return devices.includes(event.pointerType.toLowerCase());
  }

  private position(event: PointerEvent): InkPoint {
    const rect = this.getBoundingClientRect();
    return {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
      pressure: event.pressure || 0.5,
    };
  }

  private onPointerDown = (event: PointerEvent) => {
    if (!this.accepts(event) || this.pointerId !== null) return;
    event.preventDefault();
    const point = this.position(event);
    if (this.tool === "Eraser") {
      this.eraseAt(point);
      return;
    }
    this.pointerId = event.pointerId;
    this.renderRoot.querySelector("svg")!.setPointerCapture(event.pointerId);
    this.active = {
      id: this.nextId,
      tool: this.tool,
      color: this.color,
      size: this.strokeWidth,
      points: [point],
    };
  };

  private onPointerMove = (event: PointerEvent) => {
    if (this.pointerId !== event.pointerId || !this.active) return;
    event.preventDefault();
    const samples = event.getCoalescedEvents?.() ?? [event];
    const points = [...this.active.points];
    for (const sample of samples) {
      const point = this.position(sample);
      const previous = points[points.length - 1];
      if (Math.hypot(point.x - previous.x, point.y - previous.y) >= 0.25) points.push(point);
    }
    this.active = { ...this.active, points };
  };

  private onPointerUp = (event: PointerEvent) => {
    if (this.pointerId !== event.pointerId || !this.active) return;
    event.preventDefault();
    const stroke = this.active;
    this.pointerId = null;
    this.active = null;
    const svg = this.renderRoot.querySelector("svg")!;
    if (svg.hasPointerCapture(event.pointerId)) svg.releasePointerCapture(event.pointerId);
    this.strokes = [...this.strokes, stroke];
    this.nextId += 1;
    this.dispatchEvent(new Event("strokes-collected"));
  };

  private onPointerCancel = (event: PointerEvent) => {
    if (this.pointerId !== event.pointerId) return;
    this.pointerId = null;
    this.active = null;
  };

  private eraseAt(point: InkPoint) {
    const remaining = this.strokes.filter((stroke) =>
      stroke.points.every((pointA, index) => {
        const next = stroke.points[Math.min(index + 1, stroke.points.length - 1)];
        return pointSegmentDistance(point, pointA, next) > this.eraserWidth / 2;
      }),
    );
    if (remaining.length === this.strokes.length) return;
    this.strokes = remaining;
    this.dispatchEvent(new Event("strokes-erased"));
  }

  protected override render() {
    const draw = (stroke: InkStroke) => svg`
      <path
        d=${pathData(stroke)}
        stroke=${stroke.color}
        stroke-width=${stroke.size}
        stroke-opacity=${stroke.tool === "Highlighter" ? 0.5 : 1}
        data-stroke-id=${stroke.id}
        data-tool=${stroke.tool}
      ></path>`;
    return html`<svg
      @pointerdown=${this.onPointerDown}
      @pointermove=${this.onPointerMove}
      @pointerup=${this.onPointerUp}
      @pointercancel=${this.onPointerCancel}
    >
      ${this.strokes.map(draw)} ${this.active ? draw(this.active) : null}
    </svg>`;
  }
}

declare global {
  interface HTMLElementTagNameMap {
    "winui-ink-canvas": WinUIInkCanvas;
  }
}
