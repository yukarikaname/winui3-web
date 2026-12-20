#!/usr/bin/env python3
"""Score every ported control against the properties the gallery's samples use.

The standard is source-derived: a sample page is compiled from XAML, and `tools/sample-json.mjs`
keeps every property that XAML sets. If the sample sets `SelectionMode` on a GridView and the
element cannot read it, the control is not 1:1, whatever its file size or test says.

Usage: tools/conformance.py [> docs/conformance.md]
"""

import json
import os
import re
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(__file__))
import status  # noqa: E402

ROOT = os.path.join(os.path.dirname(__file__), '..')

# Layout, automation and framework properties every XAML element can carry. They are not part
# of a control's API, so they do not count against it.
FRAMEWORK = set("""
Margin Padding Width Height MinWidth MinHeight MaxWidth MaxHeight HorizontalAlignment
VerticalAlignment Visibility Style Background Foreground BorderBrush BorderThickness CornerRadius
Resources RequestedTheme IsTabStop TabIndex Tag AccessibilityView ZIndex Row Column RowSpan
ColumnSpan Left Top RightOf LeftOf Below AlignLeftWith AlignRightWith AlignTopWith AlignBottomWith
AlignLeftWithPanel AlignRightWithPanel AlignTopWithPanel AlignBottomWithPanel
AlignHorizontalCenterWith AlignVerticalCenterWith ToolTip Name AutomationId HelpText
AutomationProperties.Name AutomationProperties.AutomationId AutomationProperties.HeadingLevel
AutomationProperties.AccessibilityView AutomationProperties.LabeledBy KeyboardAccelerators
AcceleratorKey AccessKey HelpText IsFocusEngagementEnabled AllowFocusOnInteraction
ElementSoundMode IsTextScaleFactorEnabled HighContrastAdjustment UseSystemFocusVisuals
LandmarkType LocalizedLandmarkType LiveSetting XamlRoot Translation Transition
""".split())

# XAML name -> the attribute/property the element actually reads.
ALIASES = {
    'IsChecked': 'checked',
    'IsOn': 'checked',
    'IsIndeterminate': 'indeterminate',
    'IsThreeState': 'three-state',
    'IsEnabled': 'disabled',
    'NavigateUri': 'href',
    'PlaceholderText': 'placeholder',
    'Source': 'src',
    # AnimatedIcon.FallbackIconSource is an IconSource; the demo resolves it to the glyph name
    # the element's fallback-icon attribute carries (demo/sample.ts, AnimatedIcon case).
    'FallbackIconSource': 'fallback-icon',
    'SelectedIndex': 'selected',
    'Value': 'value',
    'Minimum': 'min',
    'Maximum': 'max',
    'Text': 'text',
    'Content': 'content',
    'Header': 'header',
    'Items': 'items',
    'Title': 'title',
    'Message': 'message',
    'Severity': 'severity',
}

CONTENT = {'Content', 'Text', 'Header', 'Items', 'Children', 'Child', 'Title', 'Message'}


def read(path):
    with open(os.path.join(ROOT, path), encoding='utf-8') as source:
        return source.read()


def kebab(name):
    return re.sub(r'(?<!^)(?=[A-Z])', '-', name).lower()


def component_text(tag):
    for path in status.glob.glob(os.path.join(ROOT, 'src', '**', '*.ts'), recursive=True):
        text = open(path, encoding='utf-8').read()
        if re.search(r'@customElement\("' + re.escape(tag) + r'"\)', text) or re.search(
            r'customElements\.define\("' + re.escape(tag) + r'"', text
        ):
            return text
    return ''


def implemented(text):
    names = set(re.findall(r'@property(?:\([^)]*\))?\s+(?:get\s+|set\s+)?(\w+)', text))
    for raw in re.findall(r'\(\s*([a-z-]+)\s*=', text):
        names.add(raw)
    for raw in re.findall(r'attribute:\s*"([a-z-]+)"', text):
        names.add(raw)
    out = set()
    for name in names:
        out.add(name)
        out.add(kebab(name))
    return out


def sample_properties():
    used = {}
    for name in status.glob.glob(os.path.join(ROOT, 'demo', 'public', 'samples', '*.json')):
        tree = json.load(open(name, encoding='utf-8'))

        def walk(node):
            for key in node.get('p', {}):
                if key.startswith('x:'):
                    continue
                prop = key.split('.')[-1]
                if prop in FRAMEWORK:
                    continue
                used.setdefault(node['t'], set()).add(prop)
            for child in node.get('c', []):
                walk(child)
            for value in node.get('p', {}).values():
                if isinstance(value, dict) and 't' in value:
                    walk(value)
                elif isinstance(value, list):
                    for item in value:
                        if isinstance(item, dict) and 't' in item:
                            walk(item)

        for root in tree['roots']:
            walk(root)
    return used


def main():
    mode = sys.argv[1] if len(sys.argv) > 1 else ""
    statuses = status.ledger()
    ported = [name for name, value in statuses.items() if value == 'ported']
    samples = sample_properties()

    rows = []
    for name in sorted(ported):
        tag = status.COMPONENTS.get(name)
        if not tag:
            continue
        props = samples.get(name, set())
        text = component_text(tag)
        api = implemented(text)
        missing = []
        for prop in sorted(props):
            if prop in CONTENT:
                continue
            target = ALIASES.get(prop, kebab(prop))
            if target not in api and kebab(prop) not in api:
                missing.append(prop)
        total = len([prop for prop in props if prop not in CONTENT])
        done = total - len(missing)
        coverage = None if total == 0 else round(100 * done / total)
        rows.append((coverage, name, tag, done, total, missing))

    rows.sort(key=lambda row: (row[0] is None, row[0] if row[0] is not None else 999))

    baseline = {
        name: {"coverage": coverage, "total": total}
        for coverage, name, _tag, _done, total, _missing in rows
    }
    if mode == "--json":
        print(json.dumps(baseline, indent=1, sort_keys=True))
        return
    if mode == "--check":
        old = json.loads(read("docs/conformance.json"))
        failures = []
        for name, values in baseline.items():
            if name not in old:
                failures.append("%s has no baseline" % name)
            elif values["coverage"] is not None and (
                old[name]["coverage"] is None or values["coverage"] < old[name]["coverage"]
            ):
                failures.append(
                    "%s dropped from %s%% to %s%%"
                    % (name, old[name]["coverage"], values["coverage"])
                )
        if failures:
            print("\n".join(failures), file=sys.stderr)
            raise SystemExit(1)
        print("conformance: %d controls at or above their baseline" % len(baseline))
        return
    complete = sum(1 for row in rows if row[0] == 100)
    partial = sum(1 for row in rows if row[0] is not None and row[0] < 100)
    empty = sum(1 for row in rows if row[0] == 0)
    unmeasured = sum(1 for row in rows if row[0] is None)

    print('<!-- Generated by tools/conformance.py. Do not edit. -->')
    print()
    print("A control is **source-complete** when every property the gallery's sample pages set")
    print("on it is read by its element. Anything below that is partial, and the missing")
    print("properties are listed. Framework, layout and automation properties are excluded.")
    print()
    print('| | |')
    print('| --- | --- |')
    print('| ported controls scored | %d |' % len(rows))
    print('| source-complete | %d |' % complete)
    print('| partial | %d |' % partial)
    print('| no sample property handled | %d |' % empty)
    print('| no property set by their samples | %d |' % unmeasured)
    print()
    print('| coverage | control | element | properties | missing from the element |')
    print('| --- | --- | --- | --- | --- |')
    for coverage, name, tag, done, total, missing in rows:
        label = 'n/a' if coverage is None else '%d%%' % coverage
        print('| %s | %s | \x60%s\x60 | %d/%d | %s |'
              % (label, name, tag, done, total, ', '.join(missing[:12]) or '-'))


if __name__ == '__main__':
    main()
