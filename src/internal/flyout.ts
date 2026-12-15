export type FlyoutAnchorElement = HTMLElement & {
  show?: (anchor: Element) => void | Promise<void>;
  updateComplete?: Promise<unknown>;
};

/** Open a popup at its owner without requiring every Flyout subclass to implement show(). */
export async function showFlyout(flyout: FlyoutAnchorElement, anchor: Element) {
  if (flyout.show) {
    await flyout.show(anchor);
    return;
  }
  flyout.hidden = false;
  await flyout.updateComplete;
  const rect = anchor.getBoundingClientRect();
  const size = flyout.getBoundingClientRect();
  Object.assign(flyout.style, { position: "fixed", zIndex: "60" });
  flyout.style.top =
    Math.max(4, Math.min(rect.bottom + 4, window.innerHeight - size.height - 4)) + "px";
  flyout.style.left = Math.max(4, Math.min(rect.left, window.innerWidth - size.width - 4)) + "px";
}

export function hideFlyout(flyout: FlyoutAnchorElement) {
  const close = (flyout as HTMLElement & { hide?: () => void }).hide;
  if (close) close.call(flyout);
  else flyout.hidden = true;
}
