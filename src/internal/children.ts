/**
 * Run a callback whenever the light-DOM children of `host` change.
 *
 * `slotchange` fires on the <slot> inside a component's shadow root, and the event does not
 * compose: a listener on the host never sees it. Every control that renders its own items was
 * listening there, so children added after the first render never reached it. A MutationObserver
 * on the host has no such boundary.
 */
export function onChildrenChange(host: Element, callback: () => void): void {
  new MutationObserver(() => callback()).observe(host, { childList: true });
}
