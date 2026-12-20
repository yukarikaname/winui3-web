import { test, expect, type Page } from "@playwright/test";

async function open(page: Page, name: string) {
  await page.setViewportSize({ width: 1400, height: 900 });
  await page.goto(`/index.html?w=1200&h=800&theme=light&page=${name}`);
  await page.waitForSelector(".sample-frame");
  await page.waitForTimeout(500);
}

/** Sets a named control's value the way a user drag would: value plus the input/change pair. */
async function setValue(page: Page, name: string, value: number) {
  await page.evaluate(
    ([target, next]) => {
      const slider = document.querySelector(`[data-x-name="${target}"]`) as HTMLElement & {
        value: number;
      };
      slider.value = next;
      slider.dispatchEvent(new Event("input", { bubbles: true }));
      slider.dispatchEvent(new Event("change", { bubbles: true }));
    },
    [name, value] as const,
  );
  await page.waitForTimeout(250);
}

test("the Grid page's sliders drive spacing and the rectangle's cell", async ({ page }) => {
  await open(page, "Grid");
  const state = () =>
    page.evaluate(() => {
      const grid = document.querySelector('[data-x-name="Control1"]') as HTMLElement;
      const rect = document.querySelector('[data-x-name="Rectangle1"]') as HTMLElement;
      return {
        columnGap: grid.style.columnGap,
        rowGap: grid.style.rowGap,
        gridColumn: rect.style.gridColumn,
        gridRow: rect.style.gridRow,
      };
    });
  const before = await state();
  // ColumnSpacingSlider tops out at 16, so the binding carries the clamped value through.
  await setValue(page, "ColumnSpacingSlider", 40);
  await setValue(page, "RowSpacingSlider", 12);
  await setValue(page, "ColumnSlider", 2);
  await setValue(page, "RowSlider", 1);
  const after = await state();
  expect(after.columnGap).toBe("16px");
  expect(after.rowGap).toBe("12px");
  // Grid.Column/Grid.Row are 0-based; CSS grid lines are 1-based.
  expect(after.gridColumn).toBe("3");
  expect(after.gridRow).toBe("2");
  expect(before.columnGap).not.toBe(after.columnGap);
});

test("RatingControl's clear and read-only options follow their checkboxes", async ({ page }) => {
  await open(page, "RatingControl");
  const rate = async (star: number) => {
    await page.evaluate((index) => {
      const rating = document.querySelector(".sample-frame winui-rating-control") as HTMLElement & {
        renderRoot: ParentNode;
      };
      rating.renderRoot
        .querySelectorAll("button")
        [index]?.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    }, star);
    await page.waitForTimeout(150);
    return page.evaluate(() => {
      const rating = document.querySelector(".sample-frame winui-rating-control") as HTMLElement & {
        value: number;
      };
      return rating.value;
    });
  };
  const toggle = async (label: string) => {
    await page.evaluate((text) => {
      const checkbox = [...document.querySelectorAll("winui-checkbox")].find((candidate) =>
        (candidate.textContent ?? "").includes(text),
      ) as HTMLElement | undefined;
      checkbox?.click();
    }, label);
    await page.waitForTimeout(200);
  };
  // The page starts with both checkboxes unchecked: IsClearEnabled=false, IsReadOnly=false.
  expect(await rate(2)).toBe(3);
  // Clearing is off, so clicking the rated star holds the value (SetRatingTo).
  expect(await rate(2)).toBe(3);
  await toggle("IsClearEnabled");
  // Clearing restores the no-value sentinel, -1 (c_noValueSetSentinel).
  expect(await rate(2)).toBe(-1);
  expect(await rate(2)).toBe(3);
  await toggle("IsReadOnly");
  // Read-only gates the input: no star responds.
  expect(await rate(0)).toBe(3);
});

test("the ComboBox page's font size combo drives its output", async ({ page }) => {
  await open(page, "ComboBox");
  const output = page.locator('[data-x-name="Control3Output"]');
  const combo = page.locator('[data-x-name="Combo3"]');
  // Combo3_Loaded selects index 2 -- the size 10 -- and the page's binding places it on the
  // output text; choosing another size follows through the same binding.
  await expect(output).toHaveCSS("font-size", "10px");
  await combo.getByRole("button", { name: "Open options" }).click();
  await page.getByRole("option", { name: "24", exact: true }).click();
  await expect(output).toHaveCSS("font-size", "24px");
});

test("the ComboBox page's font combo drives the output's family", async ({ page }) => {
  await open(page, "ComboBox");
  const output = page.locator('[data-x-name="Control2Output"]');
  // Combo2 lists FontHelper.Fonts and the dump's SelectedIndex 2 is Courier New; the page's
  // cast binding puts the selected family on the output text.
  await expect(output).toHaveAttribute("font-family", "Courier New");
  await expect(output).toHaveCSS("font-family", /Courier New/);
  const combo = page.locator('[data-x-name="Combo2"]');
  await combo.getByRole("combobox").click();
  await page.getByRole("option", { name: "Times New Roman", exact: true }).click();
  await expect(output).toHaveAttribute("font-family", "Times New Roman");
  await expect(output).toHaveCSS("font-family", /Times New Roman/);
});

test("the Binding page's text boxes mirror through their bindings", async ({ page }) => {
  await open(page, "Binding");
  // OneWay: the source text lands in the target; editing the target does not run back.
  await page.locator('[data-x-name="SourceTextBoxOneWay"] input').first().fill("hello oneway");
  await expect(page.locator('[data-x-name="TargetTextBoxOneWay"] input').first()).toHaveValue(
    "hello oneway",
  );
  await page.locator('[data-x-name="TargetTextBoxOneWay"] input').first().fill("edited target");
  await expect(page.locator('[data-x-name="SourceTextBoxOneWay"] input').first()).toHaveValue(
    "hello oneway",
  );

  // TwoWay: the source mirrors into the target and an edit on the target writes back
  // (UpdateSourceTrigger PropertyChanged).
  await page.locator('[data-x-name="SourceTextBoxTwoWay"] input').first().fill("two way source");
  await expect(page.locator('[data-x-name="TargetTextBoxTwoWay"] input').first()).toHaveValue(
    "two way source",
  );
  await page.locator('[data-x-name="TargetTextBoxTwoWay"] input').first().fill("edited target");
  await expect(page.locator('[data-x-name="SourceTextBoxTwoWay"] input').first()).toHaveValue(
    "edited target",
  );
});

test("the XamlCompInterop font size and margin sliders drive their target", async ({ page }) => {
  await open(page, "XamlCompInterop");
  const size = () =>
    page.evaluate(() => {
      const target = document.querySelector('[data-x-name="PopupTarget"]') as HTMLElement;
      return getComputedStyle(target).fontSize;
    });
  const margins = () =>
    page.evaluate(() => {
      const target = document.querySelector('[data-x-name="PopupTarget"]') as HTMLElement;
      const cs = getComputedStyle(target);
      return [cs.marginTop, cs.marginRight, cs.marginBottom, cs.marginLeft];
    });
  // The slider starts clamped at its minimum of 12, and the binding places that size.
  expect(await size()).toBe("12px");
  await setValue(page, "FontSizeSlider", 22);
  expect(await size()).toBe("22px");
  // The margin binding runs through doubleToThicknessConverter: a number as uniform margin.
  expect(await margins()).toEqual(["0px", "0px", "0px", "0px"]);
  await setValue(page, "MarginSlider", 24);
  expect(await margins()).toEqual(["24px", "24px", "24px", "24px"]);
});

test("the RatingControl pointer-over preview follows UpdateRatingItemsAppearance", async ({
  page,
}) => {
  // The page, its bindings and every hover poll add up on a loaded runner.
  test.setTimeout(90_000);
  await open(page, "RatingControl");
  const rating = page.locator(".sample-frame winui-rating-control").first();
  const row = await rating.evaluate((el: any) => {
    const buttons = el.renderRoot.querySelectorAll("button");
    const first = buttons[0].getBoundingClientRect();
    const last = buttons[buttons.length - 1].getBoundingClientRect();
    return { left: first.left, right: last.right, midY: first.top + first.height / 2 };
  });
  const fills = () =>
    rating.evaluate((el: any) =>
      [...el.renderRoot.querySelectorAll(".fill")].map((fill: any) => fill.className),
    );
  const hoverAt = async (fraction: number, count: number) => {
    await page.mouse.move(row.left + (row.right - row.left) * fraction, row.midY);
    await expect.poll(async () => (await fills()).length).toBe(count);
    return fills();
  };
  const leave = async (count: number) => {
    await page.mouse.move(row.left - 40, row.midY);
    await expect.poll(async () => (await fills()).length).toBe(count);
  };
  // The example has no value and no placeholder: the pointer previews ceil(fraction * max)
  // stars in the pointer-over tertiary; the empty stars keep their secondary colour.
  const halfway = await hoverAt(0.5, 3);
  expect(halfway.every((name: string) => name.includes("hover-unset"))).toBe(true);
  await hoverAt(0.95, 5);
  await leave(0);

  // With a value set, the preview keeps the accent (PointerOverSet) -- no hover-unset class.
  await rating.evaluate((el: any) => el.renderRoot.querySelectorAll("button")[2].click());
  await expect.poll(async () => (await fills()).length).toBe(3);
  const overValue = await hoverAt(0.9, 5);
  expect(overValue.some((name: string) => name.includes("hover-unset"))).toBe(false);
  await leave(3);

  // The hover handlers gate on IsReadOnly (RatingControl.cpp:838,855): no preview moves.
  // The locator chain never resolved on the loaded runners, so the checkbox flips through
  // the DOM the way the page's own binding sees it -- the host carries the click handler --
  // and the poll proves the OneWay binding reached the control.
  await page.evaluate(() => {
    const checkbox = [...document.querySelectorAll("winui-checkbox")].find((candidate) =>
      (candidate.textContent ?? "").includes("IsReadOnly"),
    );
    (checkbox as HTMLElement | undefined)?.click();
  });
  await expect.poll(() => rating.evaluate((el: any) => el.isReadOnly)).toBe(true);
  // Hovering at 90% would preview five stars if the gate were open; the value holds at three.
  await page.mouse.move(row.left + (row.right - row.left) * 0.9, row.midY);
  await expect.poll(async () => (await fills()).length).toBe(3);
  await page.waitForTimeout(250);
  expect(await fills()).toHaveLength(3);
});

test("the RatingControl placeholder example follows its slider", async ({ page }) => {
  await open(page, "RatingControl");
  // Example2 carries no Value; the slider drives PlaceholderValue, and
  // UpdateRatingItemsAppearance crops the foreground stars to the placeholder while no value
  // is set -- 2.5 leaves two full stars and the third half cropped.
  await setValue(page, "slider", 2.5);
  const state = await page.evaluate(() => {
    const rating = document.querySelectorAll("winui-rating-control")[1] as HTMLElement & {
      renderRoot: ParentNode;
      placeholderValue: number;
    };
    const fills = [...rating.renderRoot.querySelectorAll<HTMLElement>(".fill")];
    return {
      placeholder: rating.placeholderValue,
      widths: fills.map((fill) => fill.style.width),
      paintedAsPlaceholder: fills.every((fill) => fill.className.includes("placeholder")),
    };
  });
  expect(state.placeholder).toBe(2.5);
  expect(state.widths).toEqual(["100%", "100%", "50%"]);
  expect(state.paintedAsPlaceholder).toBe(true);
});

test("toggle switches drive the popup's light dismiss and the table's read-only state", async ({
  page,
}) => {
  await open(page, "Popup");
  const popupBefore = await page.evaluate(() => {
    const popup = document.querySelector('[data-x-name="StandardPopup"]') as HTMLElement & {
      lightDismiss: boolean;
    };
    return popup.lightDismiss;
  });
  await page.evaluate(() => {
    const toggleSwitch = document.querySelector(
      '[data-x-name="IsLightDismissEnabledToggleSwitch"]',
    ) as HTMLElement & { checked: boolean };
    toggleSwitch.checked = false;
    toggleSwitch.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await page.waitForTimeout(250);
  const popupAfter = await page.evaluate(() => {
    const popup = document.querySelector('[data-x-name="StandardPopup"]') as HTMLElement & {
      lightDismiss: boolean;
    };
    return popup.lightDismiss;
  });
  expect(popupBefore).toBe(true);
  expect(popupAfter).toBe(false);

  await open(page, "TableView");
  // BasicTable's CanUserResizeColumns starts from the toggle's IsOn=true; the other tables
  // carry the plain XAML property instead and keep their own value.
  const resizeBefore = await page.evaluate(() => {
    const table = document.querySelector('[data-x-name="BasicTable"]') as HTMLElement & {
      canUserResizeColumns: boolean;
    };
    return table.canUserResizeColumns;
  });
  expect(resizeBefore).toBe(true);
  await page.evaluate(() => {
    const toggleSwitch = document.querySelector(
      '[data-x-name="ResizeColumnsToggle"]',
    ) as HTMLElement & { checked: boolean };
    toggleSwitch.checked = false;
    toggleSwitch.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await page.waitForTimeout(250);
  const resizeAfter = await page.evaluate(() => {
    const table = document.querySelector('[data-x-name="BasicTable"]') as HTMLElement & {
      canUserResizeColumns: boolean;
    };
    return table.canUserResizeColumns;
  });
  expect(resizeAfter).toBe(false);

  const tableBefore = await page.evaluate(() => {
    const table = document.querySelector('[data-x-name="EditingTable"]') as HTMLElement & {
      isReadOnly: boolean;
    };
    return table.isReadOnly;
  });
  await page.evaluate(() => {
    const toggleSwitch = document.querySelector('[data-x-name="ReadOnlyToggle"]') as HTMLElement & {
      checked: boolean;
    };
    toggleSwitch.checked = true;
    toggleSwitch.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await page.waitForTimeout(250);
  const tableAfter = await page.evaluate(() => {
    const table = document.querySelector('[data-x-name="EditingTable"]') as HTMLElement & {
      isReadOnly: boolean;
    };
    return table.isReadOnly;
  });
  expect(tableBefore).toBe(false);
  expect(tableAfter).toBe(true);
});
