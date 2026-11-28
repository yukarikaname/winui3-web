#!/usr/bin/env python3
"""Resolve the theme resources a template names into concrete colours.

A template does not store colours, it stores chains: ToggleButtonBackgroundPointerOver ->
ControlFillColorSecondaryBrush -> ControlFillColorSecondary -> #0A000000. A component
generator needs the end of those chains, per theme, and they are all in the XAML.

Usage: tools/theme.py <controls/dev-CommonStyles> KEY [KEY ...]
"""

import glob
import os
import sys
import xml.etree.ElementTree as ET

XKEY = '{http://schemas.microsoft.com/winfx/2006/xaml}Key'
THEMES = ('Default', 'Light', 'Dark', 'HighContrast')

# The accent is chosen by Windows at runtime and is not in the checkout. The generated CSS
# refers to the library token instead of inventing a value; tokens.css documents its default.
SYSTEM_ACCENT = (
    'SystemAccentColor', 'SystemAccentColorLight1', 'SystemAccentColorLight2',
    'SystemAccentColorLight3', 'SystemAccentColorDark1', 'SystemAccentColorDark2',
    'SystemAccentColorDark3',
)
ACCENT_TOKEN = 'token:--winui-accent'


def local(tag):
    return tag.rsplit('}', 1)[-1]


def collect(directory):
    resources = {theme: {} for theme in THEMES}
    paths = []
    for entry in directory if isinstance(directory, list) else [directory]:
        if os.path.isdir(entry):
            paths.extend(glob.glob(os.path.join(entry, '**', '*.xaml'), recursive=True))
        else:
            paths.append(entry)
    for path in paths:
        try:
            root = ET.parse(path).getroot()
        except ET.ParseError:
            continue
        for dictionary in root.iter():
            if local(dictionary.tag) != 'ResourceDictionary':
                continue
            theme = dictionary.attrib.get(XKEY, 'Default')
            if theme not in resources:
                continue
            for node in dictionary:
                key = node.attrib.get(XKEY)
                if key:
                    # The WinUI 3 control themes are read first; generic.xaml only fills the
                    # keys they do not define, so its older values cannot override them.
                    resources[theme].setdefault(key, node)
    return resources


def resolve(resources, theme, key, seen=None):
    seen = seen or set()
    if key in seen:
        return '#00000000'
    seen.add(key)
    order = [theme, 'Default'] if theme != 'Default' else ['Default']
    for name in order:
        node = resources[name].get(key)
        if node is None:
            continue
        kind = local(node.tag)
        if kind == 'Color':
            return (node.text or '').strip()
        if kind == 'SolidColorBrush':
            value = color(resources, theme, node.attrib.get('Color', ''), seen)
            return apply_opacity(value, node.attrib.get('Opacity'))
        if kind == 'LinearGradientBrush':
            return gradient(resources, theme, node, seen)
        if kind in ('BackgroundSizing', 'x:String', 'String'):
            return (node.text or '').strip()
        if kind in ('StaticResource', 'ThemeResource'):
            return resolve(resources, theme, node.attrib.get('ResourceKey', ''), seen)
    if key in SYSTEM_ACCENT:
        return ACCENT_TOKEN
    return None


def gradient(resources, theme, node, seen):
    """Turn a LinearGradientBrush into a direction and sorted colour stops.

    The XAML stores Points, not angles: every brush in the themes runs vertically, and a
    ScaleY=-1 relative transform flips it. Stops are sorted because CSS requires it and the
    light CircleElevationBorderBrush lists its 0.70 stop before its 0.50 one.
    """
    def point(name):
        raw = node.attrib.get(name, '0,0').split(',')
        return float(raw[0]), float(raw[1])

    start, end = point('StartPoint'), point('EndPoint')
    flip = any(
        local(transform.tag) == 'ScaleTransform'
        and float(transform.attrib.get('ScaleY', '1')) < 0
        for transform in node.iter()
    )
    stops = []
    for stop in node.iter():
        if local(stop.tag) != 'GradientStop':
            continue
        colour = color(resources, theme, stop.attrib.get('Color', ''), seen)
        if colour is None:
            continue
        stops.append((float(stop.attrib.get('Offset', '0')), colour))
    if not stops:
        return None
    stops.sort()
    if flip:
        direction = '0deg'
    elif end[1] < start[1]:
        direction = '0deg'
    else:
        direction = '180deg'
    body = ';'.join('%g:%s' % (offset, colour) for offset, colour in stops)
    return 'gradient:%s:%s' % (direction, body)


def apply_opacity(value, opacity):
    """Apply a brush's Opacity attribute to the colour it paints."""
    if value is None or not opacity:
        return value
    try:
        factor = float(opacity)
    except ValueError:
        return value
    if value.startswith('#') and len(value) == 9:
        alpha = round(int(value[1:3], 16) * factor)
        return '#%02X%s' % (alpha, value[3:])
    if value.startswith('token:'):
        percent = factor * 100
        return 'color-mix(in srgb, var(%s) %g%%, transparent)' % (value[6:], percent)
    return value


def color(resources, theme, value, seen):
    value = value.strip()
    if value.startswith('#') or value.startswith('sc#'):
        return value
    if value.startswith('{'):
        inner = value[1:-1].split(None, 1)
        if len(inner) == 2:
            return resolve(resources, theme, inner[1].strip(), seen)
    return resolve(resources, theme, value, seen)


def main():
    directory, keys = sys.argv[1], sys.argv[2:]
    resources = collect(directory)
    for key in keys:
        light = resolve(resources, 'Light', key) or resolve(resources, 'Default', key)
        dark = resolve(resources, 'Dark', key) or resolve(resources, 'Default', key)
        print('%s\n  light %s\n  dark  %s' % (key, light, dark))


if __name__ == '__main__':
    main()
