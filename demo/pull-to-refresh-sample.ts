/* PullToRefreshPage.xaml.cs:108-114 -- the basic example's list carries nine control names
   and the custom-icon example's eight first names. The dump keeps the basic list (lv); the
   second one never existed in XAML: the code-behind constructor builds it (rc2 wrapping a
   200x200 lv2 with a 1px TextControlBorderBrush edge, centred, into Ex2Grid's second row,
   :47-100), so the binder builds it the same way.

   The refresh simulation is the code-behind's too: each RefreshContainer's request takes a
   deferral and starts a 500/800ms timer, whose tick inserts "NewControl N" / "New Friend N"
   at index 0 and completes the deferral (:167-186, :199-210). */
const ITEMS1 =
  "AcrylicBrush ColorPicker NavigationView ParallaxView PersonPicture PullToRefreshPage RatingsControl RevealBrush TreeView".split(
    " ",
  );
const ITEMS2 = "Mike Ben Barbra Claire Justin Shawn Drew Lili".split(" ");

function rows(values: string[]): HTMLElement[] {
  return values.map((row) => {
    const item = document.createElement("winui-list-view-item");
    item.setAttribute("value", row);
    item.textContent = row;
    return item;
  });
}

type Deferral = { complete(): void };

/* One refresh schedules one insertion; a second request restarts the wait the way
   DispatcherTimer.Start does, and each deferral completes on its own. */
function wireRefresh(
  container: HTMLElement,
  list: HTMLElement,
  values: string[],
  prefix: string,
  delay: number,
) {
  let added = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  container.addEventListener("refresh-requested", (event) => {
    const deferral = (event as CustomEvent<{ getDeferral(): Deferral }>).detail.getDeferral();
    clearTimeout(timer);
    timer = setTimeout(() => {
      values.unshift(prefix + added++);
      list.replaceChildren(...rows(values));
      deferral.complete();
    }, delay);
  });
}

export function bindPullToRefreshSample(root: HTMLElement) {
  /* The SwipeControl page names its list "lv" too, so only lists inside a PullToRefresh
     container count; the binder runs before the tree reaches the document. */
  const lists = [...root.querySelectorAll<HTMLElement>('[data-x-name="lv"]')].filter((list) =>
    list.closest("winui-pull-to-refresh"),
  );
  const basic = lists[0];
  if (basic) {
    basic.replaceChildren(...rows(ITEMS1));
    wireRefresh(basic.closest("winui-pull-to-refresh")!, basic, [...ITEMS1], "NewControl ", 500);
  }

  const grid = root.querySelector<HTMLElement>('[data-x-name="Ex2Grid"]');
  if (!grid || grid.querySelector("winui-pull-to-refresh")) return;
  const container = document.createElement("winui-pull-to-refresh");
  const list = document.createElement("winui-list-view");
  /* ListView lv2: Width/Height 200, BorderThickness 1, centred, its brush bound to
     TextControlBorderBrush so it follows the theme (PullToRefreshPage.xaml.cs:84-93). */
  list.style.width = "200px";
  list.style.height = "200px";
  list.style.justifySelf = "center";
  list.style.borderStyle = "solid";
  list.style.borderWidth = "1px";
  list.style.borderColor = "var(--winui-text-control-border)";
  list.replaceChildren(...rows(ITEMS2));
  container.append(list);
  wireRefresh(container, list, [...ITEMS2], "New Friend ", 800);
  grid.append(container);
  /* Grid.SetRow(rc2, 1) -- the grid's second row, the "*" one under the empty Auto row. */
  container.style.gridRow = "2";
}
