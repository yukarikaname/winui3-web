import type { WinUIInkCanvas, InkStroke } from "../src/ink/ink-canvas.js";
import type { WinUIInkToolbar, WinUIInkToolbarToolButton } from "../src/ink/ink-toolbar.js";

type ValueHost = HTMLElement & { value: number };
type CheckHost = HTMLElement & { checked: boolean };
type ComboHost = HTMLElement & { selectedIndex: number };
type ButtonHost = HTMLElement & { disabled: boolean };

/** InkCanvasPage.xaml.cs: input options, toolbar synchronization and saved-stroke lifecycle. */
export function bindInkSample(root: HTMLElement, names: Map<string, HTMLElement>) {
  const drawing = names.get("drawingCanvas") as WinUIInkCanvas | undefined;
  if (drawing) {
    const pen = names.get("penInput") as CheckHost | undefined;
    const mouse = names.get("mouseInput") as CheckHost | undefined;
    const touch = names.get("touchInput") as CheckHost | undefined;
    const applyDevices = () => {
      drawing.inputDeviceTypes = [
        pen?.checked && "Pen",
        mouse?.checked && "Mouse",
        touch?.checked && "Touch",
      ]
        .filter(Boolean)
        .join(" ");
    };
    for (const input of [pen, mouse, touch]) input?.addEventListener("change", applyDevices);
    applyDevices();

    const color = names.get("inkColor");
    const width = names.get("strokeWidth") as ValueHost | undefined;
    const applyAttributes = () => {
      const index = Number((color as ComboHost | undefined)?.selectedIndex ?? 0);
      drawing.color = ["black", "red", "blue"][index] ?? "black";
      if (width) drawing.strokeWidth = Number(width.value);
    };
    color?.addEventListener("selection-change", applyAttributes);
    width?.addEventListener("input", applyAttributes);
    width?.addEventListener("value-changed", applyAttributes);
    applyAttributes();

    const enabled = names.get("inkingEnabled") as CheckHost | undefined;
    const applyEnabled = () => {
      drawing.isInputEnabled = enabled?.checked === true;
    };
    enabled?.addEventListener("toggled", applyEnabled);
    applyEnabled();
    root
      .querySelector('[aria-label="Clear drawing"]')
      ?.addEventListener("click", () => drawing.clear());
  }

  const toolbar = names.get("sampleToolbar") as WinUIInkToolbar | undefined;
  const canvas = names.get("toolbarCanvas") as WinUIInkCanvas | undefined;
  if (toolbar && canvas) {
    toolbar.targetInkCanvas = canvas;
    const buttons = {
      BallpointPen: names.get("ballpointButton") as WinUIInkToolbarToolButton,
      Pencil: names.get("pencilButton") as WinUIInkToolbarToolButton,
      Highlighter: names.get("highlighterButton") as WinUIInkToolbarToolButton,
      Eraser: names.get("eraserButton") as WinUIInkToolbarToolButton,
    };
    const visible = {
      Pencil: names.get("showPencil") as CheckHost,
      Highlighter: names.get("showHighlighter") as CheckHost,
      Eraser: names.get("showEraser") as CheckHost,
    };
    const active = names.get("activeTool") as ComboHost | undefined;
    const placement = names.get("buttonFlyoutPlacement") as ComboHost | undefined;
    const tools = ["BallpointPen", "Pencil", "Highlighter", "Eraser"] as const;
    let updating = false;
    const syncSelection = () => {
      if (!active) return;
      const index = tools.indexOf(toolbar.activeTool?.tool ?? "BallpointPen");
      if (active.selectedIndex === index) return;
      updating = true;
      active.selectedIndex = index;
      queueMicrotask(() => {
        updating = false;
      });
    };
    const updateButtons = (requested = toolbar.activeTool?.tool ?? "BallpointPen") => {
      for (const [name, input] of Object.entries(visible)) {
        const button = buttons[name as keyof typeof visible];
        button.hidden = !input.checked;
      }
      const requestedButton = buttons[requested];
      toolbar.activeTool = requestedButton?.hidden ? buttons.BallpointPen : requestedButton;
      syncSelection();
    };
    for (const input of Object.values(visible)) {
      input.addEventListener("change", () => {
        if (!updating) updateButtons();
      });
    }
    toolbar.addEventListener("active-tool-changed", () => {
      if (!updating) syncSelection();
    });
    active?.addEventListener("selection-change", () => {
      if (updating) return;
      const requested = tools[active.selectedIndex] ?? "BallpointPen";
      const input = visible[requested as keyof typeof visible];
      if (input) input.checked = true;
      updating = true;
      updateButtons(requested);
      queueMicrotask(() => {
        updating = false;
      });
    });
    placement?.addEventListener("selection-change", () => {
      toolbar.buttonFlyoutPlacement = ["Auto", "Top", "Bottom", "Left", "Right"][
        placement.selectedIndex
      ];
    });
    toolbar.activeTool = buttons.BallpointPen;
    updateButtons();
    root
      .querySelector('[aria-label="Clear toolbar drawing"]')
      ?.addEventListener("click", () => canvas.clear());
  }

  const strokes = names.get("strokesCanvas") as WinUIInkCanvas | undefined;
  const countLabel = names.get("strokeCount");
  const restore = names.get("restoreButton") as ButtonHost | undefined;
  const status = names.get("strokesStatus");
  if (strokes && countLabel && restore && status) {
    let saved: InkStroke[] | null = null;
    let savedCount = 0;
    const updateCount = () => {
      const count = strokes.getStrokes().length;
      countLabel.textContent = `${count} stroke(s) on canvas`;
      restore.disabled = !(saved && count === 0);
    };
    strokes.addEventListener("strokes-collected", updateCount);
    strokes.addEventListener("strokes-erased", updateCount);
    root.querySelector('[aria-label="Save drawing"]')?.addEventListener("click", () => {
      const count = strokes.getStrokes().length;
      if (!count) {
        status.textContent = "Draw something before saving.";
        return;
      }
      saved = strokes.save();
      savedCount = count;
      updateCount();
      status.textContent = `Saved ${count} stroke(s). Clear the canvas to restore them.`;
    });
    root
      .querySelector('[aria-label="Clear saved drawing canvas"]')
      ?.addEventListener("click", () => {
        strokes.clear();
        updateCount();
        status.textContent = saved
          ? `Canvas cleared. ${savedCount} saved stroke(s) are ready to restore.`
          : "Canvas cleared. Draw and save something to restore it.";
      });
    restore.addEventListener("click", () => {
      if (!saved) {
        status.textContent = "Save a drawing before restoring it.";
        return;
      }
      if (strokes.getStrokes().length) {
        status.textContent = "Clear the canvas before restoring saved ink.";
        return;
      }
      strokes.loadStrokes(saved);
      updateCount();
      status.textContent = `Restored ${strokes.getStrokes().length} stroke(s).`;
    });
    updateCount();
  }
}
