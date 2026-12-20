#!/usr/bin/env python3
"""Report what this repository covers, measured rather than claimed.

A control counts as ported only when three things agree:
  1. docs/porting.md lists it as ported,
  2. an element with the mapped tag is defined under src/,
  3. a Playwright test names that tag.
Anything that passes 1 and 2 but fails 3 is reported as untested, not counted.

The denominators separate guide pages (no control exists to port) and blocked platform APIs
from the entries that could ship a component.

Usage: tools/status.py
"""
import glob
import json
import os
import re

ROOT = os.path.join(os.path.dirname(__file__), '..')

# Component name -> the catalogue entry it implements. Validated against src/ and tests/.
COMPONENTS = {
    'Button': 'winui-button',
    'CheckBox': 'winui-checkbox',
    'TextBox': 'winui-text-box',
    'ComboBox': 'winui-combo-box',
    'ToggleSwitch': 'winui-toggle-switch',
    'InfoBar': 'winui-info-bar',
    'NavigationView': 'winui-navigation-view',
    'SelectorBar': 'winui-selector-bar',
    'TitleBar': 'winui-title-bar',
    'ProgressBar': 'winui-progress-bar',
    'ProgressRing': 'winui-progress-ring',
    'AnimatedVisualPlayer': 'winui-animated-visual-player',
    'AnimatedIcon': 'winui-animated-icon',
    'InkCanvas / InkToolbar': 'winui-ink-canvas',
    'ParallaxView': 'winui-parallax-view',
    'MenuFlyout': 'winui-menu-flyout',
    'RadioButton': 'winui-radio-button',
    'ToggleButton': 'winui-toggle-button',
    'TextBlock': 'winui-text-block',
    'HyperlinkButton': 'winui-hyperlink-button',
    'Expander': 'winui-expander',
    'DropDownButton': 'winui-drop-down-button',
    'SplitButton': 'winui-split-button',
    'Slider': 'winui-slider',
    'PersonPicture': 'winui-person-picture',
    'PasswordBox': 'winui-password-box',
    'RichTextBlock': 'winui-rich-text-block',
    'Flyout': 'winui-flyout',
    'ContentDialog': 'winui-content-dialog',
    'BreadcrumbBar': 'winui-breadcrumb-bar',
    'Pivot': 'winui-pivot',
    'AppBarButton': 'winui-app-bar-button',
    'AppBarSeparator': 'winui-app-bar-separator',
    'AppBarToggleButton': 'winui-app-bar-toggle-button',
    'CommandBar': 'winui-command-bar',
    'Popup': 'winui-popup',
    'ToolTip': 'winui-tooltip',
    'ListView': 'winui-list-view',
    'GridView': 'winui-grid-view',
    'TabView': 'winui-tab-view',
    'TeachingTip': 'winui-teaching-tip',
    'NumberBox': 'winui-number-box',
    'AutoSuggestBox': 'winui-auto-suggest-box',
    'RepeatButton': 'winui-repeat-button',
    'RatingControl': 'winui-rating-control',
    'TreeView': 'winui-tree-view',
    'FlipView': 'winui-flip-view',
    'PipsPager': 'winui-pips-pager',
    'InfoBadge': 'winui-info-badge',
    'PagerControl': 'winui-pager-control',
    'TableView': 'winui-table-view',
    'DatePicker': 'winui-date-picker',
    'TimePicker': 'winui-time-picker',
    'CalendarView': 'winui-calendar-view',
    'CalendarDatePicker': 'winui-calendar-date-picker',
    'ItemsRepeater': 'winui-items-repeater',
    'ItemsView': 'winui-items-view',
    'SwipeControl': 'winui-swipe-control',
    'PullToRefresh': 'winui-pull-to-refresh',
    'MenuBar': 'winui-menu-bar',
    'CommandBarFlyout': 'winui-command-bar-flyout',
    'ColorPicker': 'winui-color-picker',
    'RichEditBox': 'winui-rich-edit-box',
    'ToggleSplitButton': 'winui-toggle-split-button',
}

MATERIALS = ['mica', 'mica-alt', 'acrylic', 'acrylic-window']

# (name, file-glob, regex) -- the motion is implemented when the file matches.
MOTION = [
    ('pane open / close', 'src/navigation-view/*.ts', r'transition: width'),
    ('selection indicator', 'src/navigation-view/*.ts', r'slideIndicator'),
    ('expander / settings card', 'src/motion/motion.ts', r'export function expand'),
    ('popup entrance', 'src/motion/motion.ts', r'export function popupEnter'),
    ('button brush fill', 'src/button/*.ts', r'--winui-duration-faster'),
    ('page entrance', 'demo/demo.ts', r'entrance\(target'),
    ('toggle knob and fill', 'src/toggle-switch/*.ts', r'--winui-duration-normal'),
    ('progress bar loop', 'src/progress-bar/*.ts', r'@keyframes'),
    ('refresh visualiser', 'src/pull-to-refresh/*.ts', r'duration: 300'),
]

MOTION_MISSING = [
    ('item entrance', 'EntranceThemeTransition only runs for items added to a live list'),
    ('sample storyboards', "the gallery's sample pages animate in XAML, which this does not run"),
    ('scrollbar fade', 'native scrollbars cannot be driven by the page'),
]


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as source:
        return source.read()


def element_names():
    names = set()
    for path in glob.glob(os.path.join(ROOT, 'src', '**', '*.ts'), recursive=True):
        text = open(path, encoding='utf-8').read()
        names.update(re.findall(r'@customElement\("([a-z-]+)"\)', text))
        names.update(re.findall(r'customElements\.define\("([a-z-]+)"', text))
    return names


def matches(path_glob, pattern):
    for path in glob.glob(os.path.join(ROOT, path_glob)):
        if re.search(pattern, open(path, encoding='utf-8').read()):
            return True
    return False


def surface(tag):
    """The public API one element publishes: its @property decorators."""
    for path in glob.glob(os.path.join(ROOT, 'src', '**', '*.ts'), recursive=True):
        text = open(path, encoding='utf-8').read()
        if re.search(r'@customElement\("' + re.escape(tag) + r'"\)', text) or re.search(
            r'customElements\.define\("' + re.escape(tag) + r'"', text
        ):
            return len(re.findall(r'@property', text))
    return 0


def ledger():
    statuses = {}
    for line in read('docs/porting.md').splitlines():
        match = re.match(r'^\|\s*\x60?([^|\x60]+?)\x60?\s*\|\s*(ported|covered|blocked|doc)\s*\|', line)
        if match:
            statuses[match.group(1).strip()] = match.group(2)
    return statuses


def main():
    groups = json.loads(read('demo/public/controls.json'))['groups']
    items = [item for group in groups for item in group['items']]
    statuses = ledger()
    elements = element_names()
    tests = ' '.join(open(path, encoding='utf-8').read() for path in glob.glob(os.path.join(ROOT, 'tests', '*.ts')))

    ported = [name for name, status in statuses.items() if status == 'ported']
    covered = [name for name, status in statuses.items() if status == 'covered']
    blocked = [name for name, status in statuses.items() if status == 'blocked']
    guides = [name for name, status in statuses.items() if status == 'doc']

    verified, untested, missing = [], [], []
    for name in ported:
        tag = COMPONENTS.get(name)
        if not tag or tag not in elements:
            missing.append((name, tag))
        elif re.search(r'\b' + re.escape(tag) + r'\b', tests) is None:
            untested.append((name, tag))
        else:
            verified.append(name)

    simple = {'AppBarSeparator', 'Flyout'}
    thin = [name for name in verified if name not in simple and surface(COMPONENTS[name]) <= 1]

    addressable = len(items) - len(guides) - len(blocked)
    motion = [name for name, path, pattern in MOTION if matches(path, pattern)]

    print('catalogue entries        %d' % len(items))
    print('guide pages              %d' % len(guides))
    print('blocked (platform APIs)  %d' % len(blocked))
    print('covered by markup        %d' % len(covered))
    print('ported (element + test)  %d of %d addressable entries (%d%%)'
          % (len(verified), addressable, round(100 * len(verified) / addressable)))
    print('thin public API (<=1)    %d: %s' % (len(thin), ', '.join(sorted(thin))))
    print('custom elements          %d' % len(elements))
    print('motion implemented       %d of %d measured sources'
          % (len(motion), len(MOTION)))
    if untested:
        print()
        print('ported in the ledger but no test names the element: ' +
              ', '.join('%s (%s)' % pair for pair in untested))
    if missing:
        print('ported in the ledger but no element exists: ' +
              ', '.join('%s (%s)' % (name, tag) for name, tag in missing))
    print()
    print('verified: ' + ', '.join(sorted(verified)))
    print('motion:   ' + ', '.join(motion))
    print('missing motion: ' + ', '.join(name for name, _ in MOTION_MISSING))


if __name__ == '__main__':
    main()
