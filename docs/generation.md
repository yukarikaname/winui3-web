# Generated, extracted and hand-written

The goal is to derive as much as possible from Microsoft's sources and keep the hand-written
part to behaviour that has no source representation.

## Generated today

| artefact                              | tool                                                                    | source                                |
| ------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------- |
| `src/tokens.css`                      | `tools/tokens.py`                                                       | the flattened theme palette           |
| expected metrics                      | `tools/metrics.py`                                                      | control theme XAML                    |
| motion values                         | `tools/motion.py`, `tools/composition.py`                               | theme resources and control C++       |
| catalogue, sample trees, sample media | `tools/controls.py`, `tools/sample-json.mjs`, `tools/sample-assets.mjs` | ControlInfoData.json and compiled XBF |
| icon set                              | `tools/iconset.py`                                                      | Segoe Fluent Icons, with `NOTICE.md`  |
| template tree and visual states       | `tools/template.py`                                                     | `*_themeresources.xaml`               |
| resolved theme colours                | `tools/theme.py`                                                        | `*_themeresources.xaml`               |

`tools/template.py ToggleButton_themeresources.xaml ToggleButton` prints the visual tree and
all 12 states with the properties each one changes;
`tools/theme.py CommonStyles ToggleButtonBackgroundPointerOver` resolves that state's brush
to `#80F9F9F9` (light) and `#15FFFFFF` (dark).

## What a component generator can build

From those two tools, a `tools/component.py` can emit:

- the template tree as a Lit `html` skeleton, with named parts;
- one CSS block per VisualState from its storyboard changes and the resolved colours;
- the public property surface for every property the sample pages set (the conformance list),
  wired to attributes and reflected state.

## The generator's first stage

`tools/component.py <Control> <theme.xaml> <CommonStyles-dir> <outdir>` emits the template
tree as Lit markup and one CSS rule per VisualState and template part, with every colour
resolved through `theme.py` (light and dark). `docs/generated/toggle-button.ts` is its output
for ToggleButton; `src/toggle-button/toggle-button.generated.ts` is the same CSS emitted with
`--target button --styles-only` and imported by the component.

Template parts map to the component's DOM through `PARTS` in the generator, not through guess
work in each component:

| control      | template part                 | component selector         |
| ------------ | ----------------------------- | -------------------------- |
| Button       | ContentPresenter              | host                       |
| CheckBox     | RootGrid, ContentPresenter    | host                       |
| CheckBox     | NormalRectangle, CheckGlyph   | `.box`                     |
| RadioButton  | OuterEllipse                  | `.ring`                    |
| RadioButton  | CheckOuterEllipse             | `.ring-checked`            |
| RadioButton  | CheckGlyph, PressedCheckGlyph | `.glyph`, `.pressed-glyph` |
| ToggleSwitch | OuterBorder, SwitchKnobBounds | `.track-off`, `.track-on`  |
| ToggleSwitch | SwitchKnobOff, SwitchKnobOn   | `.knob-off`, `.knob-on`    |
| ToggleSwitch | SwitchAreaGrid                | `.area`                    |

A state that names a part the map does not know, or a colour key the checkout cannot resolve,
is listed under `unresolved` in the JSON instead of being dropped silently. System accent
colours are the one substitution: they are chosen by Windows at runtime, so the generator
emits `var(--winui-accent)` and `tools/states.py` evaluates those against `tokens.css`.

`LinearGradientBrush` resources (the elevation strokes behind the button border, the radio
glyph ring and the switch knob border) are resolved to a direction and sorted stops.
`light-dark()` only takes a colour, not an image, and the button gradient even flips direction
between themes, so a gradient is emitted as `background-image` in two rules: a light rule and
a `:host-context([data-theme="dark"])` / `prefers-color-scheme` counterpart. Fills paint the
part; strokes paint a 1px masked ring on its `::after`, which keeps the border radius.

`Margin` and `HorizontalAlignment` also survive the trip: XAML writes a target such as
`SwitchKnobOn.HorizontalAlignment`, the generator reads the property out of the target path,
and translates Thickness order (left, top, right, bottom) to CSS order. The switch's knobs
therefore really move with `justify-self` and `margin` when pressed.

Three more state inputs now resolve instead of being reported missing:

- `{TemplateBinding Background | BorderBrush | Foreground}` names the control's own base
  value. The generator maps it to the same token the base CSS uses
  (`var(--winui-button-background)`, `var(--winui-control-stroke-default)`,
  `var(--winui-text-primary)`, or `transparent` for a grid that has no fill), so a state
  that resets to the binding is asserted against that token.
- `BackgroundSizing` maps to `background-origin` (`OuterBorderEdge` → `border-box`,
  `InnerBorderEdge` → `padding-box`).
- `AnimatedIcon.State` and `DownLevelCheckGlyph.Glyph` have no CSS property of their own,
  so they are exposed as custom properties on the part that owns them:
  `--winui-icon-state: PointerOverOff` and `--winui-glyph: e9ae`. The glyph element maps to
  `.dash`, the same fallback the component renders.

With those mappings `tests/state-expected.json` has an empty `unresolved` list for all six
controls, and the fixtures assert `background-color`, `background-image`, `background-origin`,
`border-color`, `color`, `justify-self`, `margin`, `--winui-icon-state` and
`--winui-glyph` in light and dark.

`--json` prints the same states as data, grouped per part with the triggers needed to enter
each one (`activate: { checked, hover, disabled, ... }`). `tools/states.py` runs it for
Button, RepeatButton, ToggleButton, CheckBox, RadioButton and ToggleSwitch and writes
`tests/state-expected.json`; `tests/components.spec.ts` drives every state in light and dark
and compares each property the template sets — background, foreground and border — against
those source values. A property the test does not know how to compare fails the test, so the
fixtures cannot quietly grow coverage that is never asserted.

## The next skins

`tools/statecoverage.py <CommonStyles-dir>` walks every `*_themeresources.xaml`, counts its
VisualStates and named parts, and compares the parts with the `PARTS` contract. It writes
`docs/state-coverage.md`, the work list for the next generated skins: a part under "missing"
needs a component DOM change, not another colour. The report also counts unresolved resources,
so a control whose theme resolves cleanly can be wired first.

## What stays hand-written

Behaviour that is code, not markup: selection models, keyboard navigation, virtualisation,
drag and drop, focus management and the web-specific event/ARIA mapping. The C++ implements
those; the XAML does not describe them. The generator should therefore produce the skin and
the state plumbing, and leave a `<control>.ts` beside it for behaviour.
