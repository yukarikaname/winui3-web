/* SwipeControlPage.xaml -- five ControlExamples the dump strips of their SwipeItems (the
   collections live in Border.Resources, which the XBF dump does not carry):

   1. Example1 (:29-66): left Reveal, Accept (E8FB) and Flag (E7C1) on the legacy theme
      brushes, with the code-behind's accept/flag toggles (:46-84) and the content text
      CheckAcceptFlagBool writes (:84-101).
   2. Example2 (:68-96): right Execute, one Archive item (E7B8) closing on invoke while the
      handler swaps the content text (:26-38).
   3. Example3 (:98-152): the list's ItemTemplate wraps every row in a SwipeControl -- left
      Reveal Reply All (#FF3e6fa7) and Open (#FFff9501), right Execute Delete (Red) whose
      handler removes the row (:41-43).
   4. Example4 (:154-187): right Execute, Lock (E72E) over the purple gradient (:159-163).
   5. Example5 (:189-219): left Reveal, Coffee over the gallery's CoffeeCup bitmap.

   Glyphs the generated icon set does not carry (E7B8, E72E, E10B, EB4B, E129 -- not in the
   Symbol enum) come from the committed icon set the Iconography page loads, inlined so
   currentColor keeps working. */
import { assetUrl } from "./base.js";

type SwipeControlElement = HTMLElement & {
  leftMode: "reveal" | "execute";
  rightMode: "reveal" | "execute";
  leftItems: HTMLElement[];
  rightItems: HTMLElement[];
};

type SwipeItemElement = HTMLElement & {
  text: string;
  iconGlyph: string;
  icon: string;
  background: string;
  foreground: string;
  behaviorOnInvoked: string;
};

function makeItem(props: Partial<Omit<SwipeItemElement, "style">>): SwipeItemElement {
  const item = document.createElement("winui-swipe-item") as SwipeItemElement;
  Object.assign(item, props);
  return item;
}

async function iconsetSvg(code: string): Promise<string> {
  const response = await fetch(assetUrl(`iconset/svg/u${code}.svg`));
  if (!response.ok) return "";
  const svg = await response.text();
  return svg.replace("<svg ", '<svg width="16" height="16" ');
}

const REVEAL_BG = "var(--swipe-reveal-item-bg)";
const REVEAL_FG = "var(--swipe-reveal-item-fg)";

function textOf(control: HTMLElement) {
  return control.querySelector("winui-text-block");
}

/* Example1 -- SwipeControlPage.xaml.cs:46-101. The XAML starts on E8FB while the
   code-behind's un-accepted state uses E10B; both are kept as written. */
function setupRevealAcceptFlag(
  control: SwipeControlElement,
  glyphs: { e10b: string; eb4b: string; e129: string },
) {
  let accepted = false;
  let flagged = false;
  const accept = makeItem({
    iconGlyph: "\uE8FB",
    text: "Accept",
    background: REVEAL_BG,
    foreground: REVEAL_FG,
  });
  const flag = makeItem({
    iconGlyph: "\uE7C1",
    text: "Flag",
    background: REVEAL_BG,
    foreground: REVEAL_FG,
  });
  control.leftMode = "reveal";
  control.leftItems = [accept, flag];
  control.addEventListener("swipe-item-invoked", (event) => {
    const item = (event as CustomEvent<{ item: HTMLElement }>).detail.item;
    if (item === accept) {
      accepted = !accepted;
      accept.iconGlyph = accepted ? "\uE711" : "";
      accept.icon = accepted ? "" : glyphs.e10b;
      accept.text = accepted ? "Cancel" : "Accept";
    } else if (item === flag) {
      flagged = !flagged;
      flag.icon = flagged ? glyphs.eb4b : glyphs.e129;
      flag.iconGlyph = "";
      flag.text = flagged ? "Unmark" : "Flag";
    } else {
      return;
    }
    const content = textOf(control);
    if (content) {
      content.textContent = accepted
        ? flagged
          ? "Swipe Right - Accepted & Flagged"
          : "Swipe Right - Accepted"
        : flagged
          ? "Swipe Right - Flagged"
          : "Swipe Right";
    }
  });
}

/* Example2 -- the Archive text toggle, SwipeControlPage.xaml.cs:27-39. */
function setupArchive(control: SwipeControlElement, archiveSvg: string) {
  let archived = false;
  const archive = makeItem({
    icon: archiveSvg,
    text: "Archive",
    behaviorOnInvoked: "close",
  });
  control.rightMode = "execute";
  control.rightItems = [archive];
  control.addEventListener("swipe-item-invoked", () => {
    archived = !archived;
    const content = textOf(control);
    if (content) content.textContent = archived ? "Archived - Swipe Left" : "Swipe Left";
  });
}

/* Example4 -- the gradient Stop offsets and colors, SwipeControlPage.xaml:159-163; the XAML
   sets BehaviorOnInvoked="Close" and no handler, so invoking only closes the row. */
function setupLock(control: SwipeControlElement, lockSvg: string) {
  const lock = makeItem({
    icon: lockSvg,
    text: "Lock",
    background: "linear-gradient(to right, #8990f9, #5b66fb 50%, #5c1df4)",
    behaviorOnInvoked: "close",
  });
  control.rightMode = "execute";
  control.rightItems = [lock];
}

/* Example5 -- BitmapIconSource over CoffeeCup.png, SwipeControlPage.xaml:194-202. */
function setupCoffee(control: SwipeControlElement) {
  const coffee = makeItem({
    icon: assetUrl("Assets/SampleMedia/CoffeeCup.png"),
    text: "Coffee",
    background: REVEAL_BG,
    foreground: REVEAL_FG,
  });
  control.leftMode = "reveal";
  control.leftItems = [coffee];
}

/* Example3's ItemTemplate -- SwipeControlPage.xaml:132-149: a 68-high SwipeControl with a
   0,1,0,0 edge in ButtonBackground, left Reveal and right Execute, content at 24px. */
function listRow(text: string): HTMLElement {
  const item = document.createElement("winui-list-view-item");
  item.setAttribute("value", text);
  const swipe = document.createElement("winui-swipe-control") as SwipeControlElement;
  swipe.leftMode = "reveal";
  swipe.rightMode = "execute";
  swipe.style.height = "68px";
  swipe.style.minWidth = "200px";
  swipe.style.borderTop = "1px solid var(--winui-button-background)";
  const block = document.createElement("winui-text-block");
  block.textContent = text;
  /* The font-size attribute, not the raw --text-size variable: the component
     pairs an explicit size with the font's natural leading, while the bare
     variable keeps the 20px body leading and clips the 24px glyphs. */
  block.setAttribute("font-size", "24");
  block.style.margin = "12px";
  block.style.alignSelf = "center";
  swipe.append(block);
  const replyAll = makeItem({
    iconGlyph: "\uE8C2",
    text: "Reply All",
    background: "#3e6fa7",
    foreground: "white",
  });
  const open = makeItem({
    iconGlyph: "\uE8C3",
    text: "Open",
    background: "#ff9501",
    foreground: "white",
  });
  const del = makeItem({
    iconGlyph: "\uE74D",
    text: "Delete",
    background: "red",
  });
  swipe.leftItems = [replyAll, open];
  swipe.rightItems = [del];
  swipe.addEventListener("swipe-item-invoked", (event) => {
    if ((event as CustomEvent<{ item: HTMLElement }>).detail.item === del) item.remove();
  });
  item.append(swipe);
  return item;
}

export function bindSwipeControlSample(root: HTMLElement) {
  /* The PullToRefresh page names its list "lv" too, and every binder runs on every page, so
     the list work stays out of that page's containers. */
  const list = root.querySelector<HTMLElement>('[data-x-name="lv"]');
  if (list && list.tagName === "WINUI-LIST-VIEW" && !list.closest("winui-pull-to-refresh")) {
    list.replaceChildren(...[1, 2, 3, 4].map((n) => listRow(`Swipe Item ${n}`)));
  }
  /* The four standalone controls, in document order: Example1, Example2, Example4, Example5.
     Example3's template control lives in the list rows built above. */
  const controls = [...root.querySelectorAll<SwipeControlElement>("winui-swipe-control")].filter(
    (control) => !control.closest("winui-list-view-item"),
  );
  if (!controls.length) return;
  void Promise.all([
    iconsetSvg("E10B"),
    iconsetSvg("EB4B"),
    iconsetSvg("E129"),
    iconsetSvg("E7B8"),
    iconsetSvg("E72E"),
  ]).then(([e10b, eb4b, e129, e7b8, e72e]) => {
    if (controls[0]) setupRevealAcceptFlag(controls[0], { e10b, eb4b, e129 });
    if (controls[1]) setupArchive(controls[1], e7b8);
    if (controls[2]) setupLock(controls[2], e72e);
    if (controls[3]) setupCoffee(controls[3]);
  });
}
