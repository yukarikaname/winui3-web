/**
 * WinUI's motion, on the Web Animations API.
 *
 * The durations and curves come from src/motion-tokens.css, which tools/motion.py generates
 * from the framework's own theme resources. This module only knows how WinUI *composes* them,
 * which is the part a CSS transition cannot express:
 *
 *   - implicit animations retarget. A second animation starts from wherever the first had
 *     got to, so we cancel the old one and let the browser read the current computed value.
 *   - an entrance is two animations, not one: offset over 400ms and opacity over 200ms, the
 *     pair the Gallery itself declares in its ImplicitAnimationSet.
 *   - reduced motion means the end state, immediately.
 */

export type DurationName = "faster" | "fast" | "normal" | "medium" | "slow";

export type EasingName = "standard" | "decelerate" | "accelerate" | "emphasized" | "exit";

export interface AnimateOptions {
  duration?: DurationName | number;
  easing?: EasingName | string;
  delay?: number;
  fill?: FillMode;
}

export interface EntranceOptions {
  /** Distance in px along Y the element travels; WinUI content enters from 24. */
  distance?: number;
  /** Offset duration in ms. */
  duration?: number;
  /** Opacity duration in ms; WinUI fades faster than it travels. */
  fade?: number;
  delay?: number;
}

const fallbackDuration: Record<DurationName, number> = {
  faster: 83,
  fast: 167,
  normal: 250,
  medium: 333,
  slow: 467,
};

const fallbackEasing: Record<EasingName, string> = {
  standard: "cubic-bezier(0,0,0,1)",
  decelerate: "cubic-bezier(0.1,0.9,0.2,1)",
  accelerate: "cubic-bezier(0.2,0,0,1)",
  emphasized: "cubic-bezier(0,0.35,0.15,1)",
  exit: "cubic-bezier(0.15,0.64,0.25,1)",
};

const properties = new Map<string, string>();
const running = new WeakMap<Element, Map<string, Animation>>();

function token(el: Element, name: string): string {
  const cached = properties.get(name);
  if (cached !== undefined) return cached;
  const value = getComputedStyle(el).getPropertyValue(name).trim();
  properties.set(name, value);
  return value;
}

function millis(el: Element, duration: DurationName | number): number {
  if (typeof duration === "number") return duration;
  const declared = token(el, "--winui-duration-" + duration);
  const parsed = Number.parseFloat(declared);
  return Number.isFinite(parsed) ? parsed : fallbackDuration[duration];
}

function curve(el: Element, easing: EasingName | string): string {
  const declared = token(el, "--winui-ease-" + easing);
  if (declared) return declared;
  const name = easing as EasingName;
  return fallbackEasing[name] ?? easing;
}

export function prefersReducedMotion(): boolean {
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Run an animation, cancelling the one in the same slot. WinUI calls this retargeting: the
 * new animation reads the element's current value as its start, so an interrupted transition
 * continues from where it was instead of snapping back.
 */
export function animate(
  el: Element,
  keyframes: Keyframe[],
  options: AnimateOptions = {},
  slot = "default",
): Animation | null {
  if (typeof (el as HTMLElement).animate !== "function") return null;

  let slots = running.get(el);
  if (!slots) {
    slots = new Map();
    running.set(el, slots);
  }
  slots.get(slot)?.cancel();

  if (prefersReducedMotion()) {
    keyframes = [keyframes[keyframes.length - 1]];
  }

  const animation = (el as HTMLElement).animate(keyframes, {
    duration: millis(el, options.duration ?? "normal"),
    easing: curve(el, options.easing ?? "standard"),
    delay: options.delay ?? 0,
    fill: options.fill ?? "both",
  });
  slots.set(slot, animation);
  return animation;
}

/**
 * WinUI's implicit animation for a single property: animate *to* this value, from wherever the
 * element is now.
 */
export function implicit(
  el: Element,
  to: Keyframe,
  options: AnimateOptions = {},
  slot = "implicit",
): Animation | null {
  return animate(el, [to], options, slot);
}

/**
 * The pair of animations WinUI uses when content enters: it travels up into place while it
 * fades in. The Gallery's home page declares exactly these numbers (24px, 400ms/200ms).
 */
export function entrance(el: Element, options: EntranceOptions = {}): void {
  const distance = options.distance ?? 24;
  const delay = options.delay ?? 0;
  animate(
    el,
    [{ transform: "translateY(" + distance + "px)" }, { transform: "translateY(0px)" }],
    { duration: options.duration ?? 400, easing: "decelerate", delay, fill: "backwards" },
    "offset",
  );
  animate(
    el,
    [{ opacity: "0" }, { opacity: "1" }],
    { duration: options.fade ?? 200, easing: "decelerate", delay, fill: "backwards" },
    "opacity",
  );
}

/** Entrance with a stagger, the way a list of samples arrives on the Gallery's home page. */
export function stagger(
  elements: Iterable<Element>,
  options: EntranceOptions & { step?: number } = {},
): void {
  const step = options.step ?? 50;
  let index = 0;
  for (const element of elements) {
    entrance(element, { ...options, delay: (options.delay ?? 0) + index * step });
    index += 1;
  }
}

/**
 * PopupThemeTransition, the animation FlyoutBase gives every popup.
 *
 * The offset is `FlyoutBase::g_entranceThemeOffset` = 50.0 (FlyoutBase_partial.cpp); the
 * transition's own duration is generated in C++ and is not in this checkout, so the
 * framework's normal control duration (250ms) stands in, as it does elsewhere here.
 */
export function popupEnter(el: Element, slot = "open", axis: "x" | "y" = "y") {
  const offset = axis === "x" ? "translateX(50px)" : "translateY(50px)";
  const rest = axis === "x" ? "translateX(0)" : "translateY(0)";
  return animate(
    el,
    [
      { opacity: "0", transform: offset },
      { opacity: "1", transform: rest },
    ],
    { duration: 250, easing: "decelerate" },
    slot,
  );
}

/**
 * Expander's content transition: 333 ms on cubic-bezier(0,0,0,1) when opening, 167 ms on
 * cubic-bezier(1,1,0,1) when closing (Expander_themeresources.xaml). The element keeps its
 * measured height for the duration, then returns to the stylesheet's control.
 */
export function expand(el: HTMLElement, open: boolean, done?: () => void) {
  if (open) el.style.display = "block";
  const height = el.scrollHeight;
  el.style.overflow = "hidden";
  const animation = animate(
    el,
    [
      { height: (open ? 0 : height) + "px", opacity: open ? "0" : "1" },
      { height: (open ? height : 0) + "px", opacity: open ? "1" : "0" },
    ],
    {
      duration: open ? 333 : 167,
      easing: open ? "cubic-bezier(0, 0, 0, 1)" : "cubic-bezier(1, 1, 0, 1)",
      fill: "both",
    },
  );
  const finish = () => {
    el.style.height = "";
    el.style.overflow = "";
    el.style.opacity = "";
    // Opening hands the element back to its CSS rule; only a closed one needs the inline
    // display, which is why a group left expanded could stay block in the compact rail.
    el.style.display = open ? "" : "none";
    done?.();
  };
  if (animation) animation.finished.then(finish).catch(finish);
  else finish();
}
