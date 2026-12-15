export type FlyoutAnchorElement = HTMLElement & {
  show?: (anchor: Element) => void | Promise<void>;
  updateComplete?: Promise<unknown>;
  placement?: string;
};

/** Position an open popup using FlyoutPlacementMode and keep it inside the viewport. */
export function placeFlyout(flyout: FlyoutAnchorElement, anchor: Element) {
  const rect = anchor.getBoundingClientRect();
  const size = flyout.getBoundingClientRect();
  const placement = (flyout.placement ?? "auto").toLowerCase().replace(/[\s_-]/g, "");
  let top = rect.bottom + 4;
  let left = rect.left;
  if (placement === "top" || placement.startsWith("topedge")) {
    top = rect.top - size.height - 4;
  } else if (placement === "right" || placement.startsWith("rightedge")) {
    top = rect.top;
    left = rect.right + 4;
  } else if (placement === "left" || placement.startsWith("leftedge")) {
    top = rect.top;
    left = rect.left - size.width - 4;
  }
  if (placement === "full") {
    Object.assign(flyout.style, {
      position: "fixed",
      zIndex: "60",
      top: "0",
      left: "0",
      width: window.innerWidth + "px",
      height: window.innerHeight + "px",
      maxWidth: "none",
      maxHeight: "none",
    });
    return;
  }
  Object.assign(flyout.style, { position: "fixed", zIndex: "60" });
  flyout.style.top = Math.max(4, Math.min(top, window.innerHeight - size.height - 4)) + "px";
  flyout.style.left = Math.max(4, Math.min(left, window.innerWidth - size.width - 4)) + "px";
}

/** Open a popup at its owner without requiring every Flyout subclass to implement show(). */
export async function showFlyout(flyout: FlyoutAnchorElement, anchor: Element) {
  if (flyout.show) {
    await flyout.show(anchor);
    return;
  }
  flyout.hidden = false;
  await flyout.updateComplete;
  placeFlyout(flyout, anchor);
}

export function hideFlyout(flyout: FlyoutAnchorElement) {
  const close = (flyout as HTMLElement & { hide?: () => void }).hide;
  if (close) close.call(flyout);
  else flyout.hidden = true;
}
