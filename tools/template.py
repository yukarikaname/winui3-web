#!/usr/bin/env python3
"""Read a control's XAML template into the pieces a web component needs.

The template is the visual contract: the element tree, the properties each part carries, and
the VisualStates with the setters they apply. That is what a generator can turn into a Lit
skeleton and CSS; behaviour (selection, keyboard, scrolling) is code and is not in the file.

Usage: tools/template.py <theme.xaml> <Control> [--json]
"""

import json
import sys
import xml.etree.ElementTree as ET


def local(tag):
    return tag.rsplit('}', 1)[-1]


def props(element):
    out = {}
    for key, value in element.attrib.items():
        name = key.rsplit('}', 1)[-1]
        if name in ('Name', 'Key', 'ConnectionId', 'Class', 'Ignorable'):
            if name == 'Name':
                out['name'] = value
            continue
        out[name] = value
    return out


def tree(element):
    children = [tree(child) for child in element if local(child.tag) not in (
        'VisualStateManager.VisualStateGroups', 'VisualState.Setters', 'Storyboard',
    )]
    return {'type': local(element.tag), 'properties': props(element), 'children': children}


def states(root):
    found = []
    for group in root.iter():
        if local(group.tag) != 'VisualStateGroup':
            continue
        for state in group:
            if local(state.tag) != 'VisualState':
                continue
            name = state.attrib.get('{http://schemas.microsoft.com/winfx/2006/xaml}Name') or state.attrib.get('Name')
            setters = []
            storyboard = 0
            for node in state.iter():
                if local(node.tag) == 'Setter':
                    setters.append({
                        'target': node.attrib.get('Target', ''),
                        'property': node.attrib.get('Property', ''),
                        'value': node.attrib.get('Value', ''),
                    })
                elif local(node.tag) == 'ObjectAnimationUsingKeyFrames':
                    key = next((child for child in node if local(child.tag).endswith('KeyFrame')), None)
                    setters.append({
                        'target': node.attrib.get('Storyboard.TargetName', ''),
                        'property': node.attrib.get('Storyboard.TargetProperty', ''),
                        'value': key.attrib.get('Value', '') if key is not None else '',
                    })
                    storyboard += 1
                elif local(node.tag) in ('Storyboard', 'DoubleAnimation', 'ColorAnimation'):
                    storyboard += 1
            found.append({'name': name, 'group': group.attrib.get('{http://schemas.microsoft.com/winfx/2006/xaml}Name') or group.attrib.get('Name') or '', 'setters': setters, 'animations': storyboard})
    return found


def main():
    path, control = sys.argv[1], sys.argv[2]
    root = ET.parse(path).getroot()
    style = None
    for candidate in root.iter():
        if local(candidate.tag) != 'Style':
            continue
        if candidate.attrib.get('TargetType', '').split(':')[-1] != control:
            continue
        if any(local(child.tag) == 'Setter' and child.attrib.get('Property') == 'Template'
               for child in candidate):
            style = candidate
            break
    if style is None:
        raise SystemExit('no template for ' + control)
    template = next(node for node in style.iter() if local(node.tag) == 'ControlTemplate')
    data = {
        'control': control,
        'tree': tree(template),
        'states': states(template),
    }
    if '--json' in sys.argv:
        print(json.dumps(data, indent=1))
        return
    print('# %s template' % control)
    print()
    print('- root: %s' % data['tree']['type'])
    print('- states: %d' % len(data['states']))
    print('- animated states: %d' % sum(1 for state in data['states'] if state['animations']))
    print()
    for state in data['states']:
        print('## %s' % state['name'])
        for setter in state['setters'][:6]:
            print('- %s.%s = %s' % (setter['target'], setter['property'], setter['value']))


if __name__ == '__main__':
    main()
