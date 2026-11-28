#!/usr/bin/env python3
"""Build the state fixtures from the controls' theme XAML.

Each fixture is tools/component.py's --json output for that control, with the accent token
and color-mix() expressions evaluated against src/tokens.css. The test compares the element's
computed values with these numbers, so the expectation comes from the template rather than
from the implementation.

Usage: tools/states.py <CommonStyles-dir> [out.json]
"""

import json
import os
import re
import subprocess
import sys

CONTROLS = ['Button', 'RepeatButton', 'ToggleButton', 'CheckBox', 'RadioButton', 'ToggleSwitch',
            'HyperlinkButton']
TARGET = {'RepeatButton': 'button', 'ToggleButton': 'button', 'RadioButton': 'button',
          'ToggleSwitch': 'button', 'HyperlinkButton': 'a'}
GUARD = {'Button': ':not([appearance="accent"]):not([appearance="subtle"])'}


def read_tokens():
    here = os.path.dirname(os.path.abspath(__file__))
    text = open(os.path.join(here, '..', 'src', 'tokens.css'), encoding='utf-8').read()
    blocks = {}
    for name, marker in (('light', ':root, :root[data-theme="light"] {'),
                         ('dark', ':root[data-theme="dark"] {')):
        start = text.index(marker) + len(marker)
        end = text.index('}', start)
        blocks[name] = dict(re.findall(r'--([\w-]+):\s*([^;]+);', text[start:end]))
    return blocks


def rgba(value):
    if value.startswith('#'):
        if len(value) == 9:
            return (int(value[3:5], 16), int(value[5:7], 16), int(value[7:9], 16),
                    int(value[1:3], 16) / 255)
        return (int(value[1:3], 16), int(value[3:5], 16), int(value[5:7], 16), 1)
    numbers = [float(n) for n in re.findall(r'[\d.]+', value)]
    return (round(numbers[0]), round(numbers[1]), round(numbers[2]),
            numbers[3] if len(numbers) > 3 else 1)


def show(colour):
    red, green, blue, alpha = colour
    return 'rgba(%d, %d, %d, %.3f)' % (red, green, blue, alpha)


def evaluate(value, tokens, theme):
    if value.lower() == 'transparent':
        return 'rgba(0, 0, 0, 0.000)'
    token = re.fullmatch(r'var\(--([\w-]+)\)', value)
    if token:
        found = tokens[theme].get(token.group(1))
        return found if found is None else show(rgba(found))
    mix = re.fullmatch(
        r'color-mix\(in srgb, var\(--([\w-]+)\) ([\d.]+)%, transparent\)', value)
    if mix and mix.group(1) in tokens[theme]:
        red, green, blue, alpha = rgba(tokens[theme][mix.group(1)])
        return show((red, green, blue, alpha * float(mix.group(2)) / 100))
    return value


def fixture(control, common, tokens):
    theme = os.path.join(common, control + '_themeresources.xaml')
    command = [sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)),
                                            'component.py'),
               control, theme, common, os.path.join('docs', 'generated'), '--json']
    data = json.loads(subprocess.check_output(command))
    for state in data['states']:
        for part in state['parts'].values():
            for theme_name in ('light', 'dark'):
                for name, value in list(part[theme_name].items()):
                    part[theme_name][name] = evaluate(value, tokens, theme_name)
    data['target'] = TARGET.get(control, '')
    return data


def main():
    common = sys.argv[1]
    tokens = read_tokens()
    out = {'controls': {name: fixture(name, common, tokens) for name in CONTROLS}}
    text = json.dumps(out, indent=1)
    if len(sys.argv) > 2:
        open(sys.argv[2], 'w', encoding='utf-8').write(text + '\n')
        print(sys.argv[2])
    else:
        print(text)


if __name__ == '__main__':
    main()
