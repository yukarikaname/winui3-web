#!/usr/bin/env python3
"""Translate AnimatedFind/Settings Composition sources into verified Bodymovin JSON."""
import copy
import json
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(__file__), '..')
NUMBER = r'(-?[0-9.]+)F'


def contours(text, function):
    match = re.search(r'CanvasGeometry> ' + re.escape(function) + r'\s*\{(.*?)\n    \}', text, re.S)
    if not match:
        raise ValueError('missing geometry function: ' + function)
    body = match.group(1)
    start = re.search(r'BeginFigure\(\{\s*' + NUMBER + r',\s*' + NUMBER, body)
    if not start:
        raise ValueError('missing BeginFigure: ' + function)
    vertices = [[float(start.group(1)), float(start.group(2))]]
    incoming, outgoing = [[0.0, 0.0]], []
    for command in re.finditer(r'sink->(AddLine|AddBezier)\(', body):
        kind = command.group(1)
        line = body[command.start():body.find('\n', command.start())]
        values = [float(value) for value in re.findall(NUMBER, line)]
        if kind == 'AddLine':
            if len(values) != 2:
                raise ValueError('bad AddLine: ' + function)
            outgoing.append([0.0, 0.0])
            vertices.append(values)
            incoming.append([0.0, 0.0])
        else:
            if len(values) != 6:
                raise ValueError('bad AddBezier: ' + function)
            previous = vertices[-1]
            outgoing.append([values[0] - previous[0], values[1] - previous[1]])
            end = values[4:6]
            incoming.append([values[2] - end[0], values[3] - end[1]])
            vertices.append(end)
    outgoing.append([0.0, 0.0])
    return {'i': incoming, 'o': outgoing, 'v': vertices,
            'c': 'D2D1_FIGURE_END_CLOSED' in body}


def animated(values):
    if isinstance(values, dict) and values.get('a') == 1:
        return values
    return {'a': 0, 'k': values}


def keys(entries):
    result = []
    for index, entry in enumerate(entries):
        frame, start, *rest = entry
        key = {'t': frame, 's': start if isinstance(start, list) else [start]}
        if index + 1 < len(entries):
            end, easing = rest if rest else (entries[index + 1][1], None)
            key['e'] = end if isinstance(end, list) else [end]
            outgoing, incoming = easing or ([0, 0], [1, 1])
            key['o'] = {'x': [outgoing[0]], 'y': [outgoing[1]]}
            key['i'] = {'x': [incoming[0]], 'y': [incoming[1]]}
        result.append(key)
    return {'a': 1, 'k': result}


def group(shapes, rotation=0):
    transform = {'ty': 'tr', 'a': {'a': 0, 'k': [0, 0]}, 'p': {'a': 0, 'k': [0, 0]},
                 's': {'a': 0, 'k': [100, 100]}, 'r': {'a': 0, 'k': rotation},
                 'o': {'a': 0, 'k': 100}}
    return {'ty': 'gr', 'it': shapes + [transform]}


def path_shapes(paths, stroke=False, width=2.5, rotation=0):
    # completeData converts controls in place; each state layer needs independent paths.
    shapes = [{'ty': 'sh', 'ks': {'a': 0, 'k': copy.deepcopy(path)}} for path in paths]
    paint = {'ty': 'st' if stroke else 'fl', 'c': {'a': 0, 'k': [0, 0, 0, 1]},
             'o': {'a': 0, 'k': 100}, 'r': 1}
    if stroke:
        paint.update({'w': {'a': 0, 'k': width}, 'lc': 2, 'lj': 2})
    shapes.append(paint)
    return [group(shapes, rotation)]


def layer(index, name, ip, op, shapes, anchor, position, scale, rotation=0, opacity=100):
    return {'ddd': 0, 'ind': index, 'ty': 4, 'nm': name, 'sr': 1,
        'ks': {'o': animated(opacity), 'r': animated(rotation),
               'p': animated(position), 'a': {'a': 0, 'k': anchor}, 's': animated(scale)},
        'ao': 0, 'shapes': shapes, 'ip': ip, 'op': op, 'st': 0, 'bm': 0}


def document(name, frames, layers):
    return {'v': '5.7.4', 'fr': 60, 'ip': 0, 'op': frames, 'w': 48, 'h': 48,
            'nm': name, 'ddd': 0, 'assets': [], 'layers': layers}


def markers(text):
    body = re.search(r'Markers\(\)\s*\{(.*?)\n\}', text, re.S)
    if not body:
        raise ValueError('missing Markers()')
    return {name: float(value) for name, value in re.findall(r'L"([^"]+)",\s*([0-9.]+)', body.group(1))}


def settings(text):
    paths = [contours(text, 'Geometry_%d()' % index) for index in range(1, 5)]
    anchor = [55.8590012, 33.2389984]
    normal = keys([(0, [0]), (10, [0], [0], None), (19, [0], [-20], [[0.167, 0.167], [1, 1]]),
                   (20, [-20], [0], None), (30, [0], [0], None), (39, [0], [-20], [[0.167, 0.167], [1, 1]])])
    pressed_normal = keys([(0, [0]), (30, [0], [0], None), (40, [0], [-20], [[0.167, 0.167], [1, 1]]),
                           (79, [-20], [360], [[0, 0], [0, 1]])])
    pressed_pointer = keys([(70, [0], [0], None), (80, [0], [-20], [[0.167, 0.167], [1, 1]]),
                            (119, [-20], [360], [[0, 0], [0, 1]])])
    layers = [
        layer(1, 'PressedToPointerOver', 80, 120, path_shapes(paths), anchor, [24, 24], [300, 300], pressed_pointer),
        layer(2, 'PressedToNormal', 40, 80, path_shapes(paths), anchor, [24, 24], [300, 300], pressed_normal),
        layer(3, 'Normal/PointerOver/Pressed', 0, 40, path_shapes(paths), anchor, [24, 24], [300, 300], normal),
    ]
    for required in ['RotationAngleInDegreesScalarAnimation_0_to_m20', '0.583333313F',
                     '0.658333361F', '0.991666675F', 'Geometry_4()']:
        if required not in text:
            raise ValueError('AnimatedSettings source changed: ' + required)
    return document('Controls_04_Settings', 120, layers)


def find(text):
    handle = path_shapes([contours(text, 'Geometry()')])
    anchor = [13.566, 278.109985]
    positions = keys([
        (0, [19.213, 28.787]), (10, [19.213, 28.787], [19.213, 28.787], None),
        (19, [19.213, 28.787], [20.963, 27.037], [[0.35, 0], [0, 1]]),
        (20, [20.963, 27.037], [19.213, 28.787], None),
        (30, [19.213, 28.787], [19.213, 28.787], None),
        (39, [19.213, 28.787], [20.963, 27.037], [[0.35, 0], [0, 1]]),
        (40, [20.963, 27.037], [20.963, 27.037], None),
        (45, [20.963, 27.037], [17.182, 30.818], [[0.75, 0], [0.75, 1]]),
        (59, [17.182, 30.818], [19.213, 28.787], [[0.167, 0.167], [0, 1]]),
        (60, [19.213, 28.787], [20.963, 27.037], None),
        (65, [20.963, 27.037], [17.182, 30.818], [[0.75, 0], [0.75, 1]]),
        (79, [17.182, 30.818], [19.213, 28.787], [[0.167, 0.167], [0, 1]]),
    ])
    for index, to, ti in [(2, [0.292, -0.292], [-0.292, 0.292]),
                          (5, [0.292, -0.292], [-0.292, 0.292]),
                          (7, [-0.63, 0.63], [0, 0]),
                          (8, [0, 0], [-0.339, 0.339]),
                          (10, [-0.63, 0.63], [0, 0]),
                          (11, [0, 0], [-0.339, 0.339])]:
        positions['k'][index]['to'] = to
        positions['k'][index]['ti'] = ti
    scale = keys([(0, [92.286, 92.286]), (10, [92.286, 92.286], [92.286, 92.286], None),
                  (19, [92.286, 92.286], [73.829, 73.829], [[0.35, 0], [0, 1]]),
                  (20, [73.829, 73.829], [92.286, 92.286], None),
                  (30, [92.286, 92.286], [92.286, 92.286], None),
                  (39, [92.286, 92.286], [73.829, 73.829], [[0.35, 0], [0, 1]]),
                  (40, [73.829, 73.829], [73.829, 73.829], None),
                  (45, [73.829, 73.829], [110.743, 110.743], [[0.45, 0], [0.75, 1]]),
                  (59, [110.743, 110.743], [92.286, 92.286], [[0.167, 0.167], [0, 1]]),
                  (60, [92.286, 92.286], [73.829, 73.829], None),
                  (65, [73.829, 73.829], [110.743, 110.743], [[0.45, 0], [0.75, 1]]),
                  (79, [110.743, 110.743], [92.286, 92.286], [[0.167, 0.167], [0, 1]])])
    stroke = keys([(0, [2.5]), (10, [2.5], [2.5], None), (19, [2.5], [3], [[0.167, 0.167], [0, 1]]),
                   (20, [3], [2.5], None), (30, [2.5], [2.5], None),
                   (39, [2.5], [3], [[0.167, 0.167], [0, 1]]), (40, [3], [3], None),
                   (45, [3], [2.2], [[0.55, 0], [0.75, 1]]),
                   (59, [2.2], [2.5], [[0.167, 0.167], [0, 1]]),
                   (60, [2.5], [3], None), (65, [3], [2.2], [[0.55, 0], [0.75, 1]]),
                   (79, [2.2], [2.5], [[0.167, 0.167], [0, 1]])])
    ellipse = [{'ty': 'gr', 'it': [
        {'ty': 'el', 'p': {'a': 0, 'k': [0, 0]}, 's': {'a': 0, 'k': [28.375, 28.375]}},
        {'ty': 'st', 'c': {'a': 0, 'k': [0, 0, 0, 1]}, 'o': {'a': 0, 'k': 100},
         'w': stroke, 'lc': 2, 'lj': 2},
        {'ty': 'tr', 'a': {'a': 0, 'k': [0, 0]}, 'p': {'a': 0, 'k': [0, 0]},
         's': {'a': 0, 'k': [100, 100]}, 'r': {'a': 0, 'k': 0}, 'o': {'a': 0, 'k': 100}}]}]
    layers = [layer(1, 'Search handle', 0, 80, handle, anchor, positions, [300, 300]),
              layer(2, 'Search ellipse', 0, 80, ellipse, [0, 0], [24, 24], scale, opacity=97)]
    for required in ['OffsetVector2Animation', 'ScalarAnimation_1_to_1',
                     'StrokeThicknessScalarAnimation_2p5_to_2p5', 'Ellipse_14p188']:
        if required not in text:
            raise ValueError('AnimatedFind source changed: ' + required)
    return document('Controls_05_Search', 80, layers)


def animation_keys(text, function, frames, vector=False):
    match = re.search(r'KeyFrameAnimation ' + re.escape(function) + r'\s*\{(.*?)\n    \}', text, re.S)
    if not match:
        raise ValueError('missing animation: ' + function)
    body = match.group(1)
    values = []
    initial = re.search(r'CreateVector2KeyFrameAnimation\(' if vector else r'CreateScalarKeyFrameAnimation\(', body)
    pattern = r'(?:CreateVector2KeyFrameAnimation|InsertKeyFrame)' if vector else r'(?:CreateScalarKeyFrameAnimation|InsertKeyFrame)'
    calls = re.finditer(pattern + r'\(\s*' + NUMBER + r',\s*' + (r'\{\s*' + NUMBER + r',\s*' + NUMBER + r'\s*\}' if vector else NUMBER), body)
    for call in calls:
        numbers = re.findall(NUMBER, call.group(0))
        progress = float(numbers[0])
        value = [float(numbers[1]), float(numbers[2])] if vector else [float(numbers[1])]
        tail = body[call.end():body.find('\n', call.end())]
        values.append((progress * frames, value, tail))
    if not values:
        raise ValueError('empty animation: ' + function)
    result = []
    for index, (frame, value, tail) in enumerate(values):
        key = {'t': frame, 's': value}
        if index + 1 < len(values):
            key['e'] = values[index + 1][1]
            if 'CubicBezierEasingFunction' in tail:
                numbers = re.findall(NUMBER, tail)
                if len(numbers) < 4:
                    definition = re.search(r'(CubicBezierEasingFunction_\d+)\(\)', tail)
                    if definition:
                        block = re.search(definition.group(1) + r'\(\)\s*\{(.*?)\n    \}', text, re.S)
                        numbers = re.findall(NUMBER, block.group(1)) if block else []
                if len(numbers) >= 4:
                    key['o'] = {'x': [numbers[0]], 'y': [numbers[1]]}
                    key['i'] = {'x': [numbers[2]], 'y': [numbers[3]]}
            if 'o' not in key:
                key['o'] = {'x': [0], 'y': [0]}
                key['i'] = {'x': [1], 'y': [1]}
            if 'HoldThenStepEasingFunction' in tail:
                key['h'] = 1
        result.append(key)
    return {'a': 1, 'k': result}


def shifted(animation, dx=0, dy=0):
    data = copy.deepcopy(animation)
    for key in data['k']:
        for name in ['s', 'e']:
            if name in key:
                key[name] = [key[name][0] + dx, key[name][1] + dy]
    return data


def opacity_keys(text, function, frames):
    data = animation_keys(text, function, frames)
    for key in data['k']:
        for name in ['s', 'e']:
            if name in key:
                key[name] = [key[name][0] * 100]
    return data


def scale_pair(x, y):
    data = copy.deepcopy(x)
    for index, key in enumerate(data['k']):
        for name in ['s', 'e']:
            if name in key:
                key[name] = [key[name][0] * 100, y['k'][index][name][0] * 100]
    return data


def back(text):
    paths = [contours(text, 'Geometry_%d()' % index) for index in range(3)]
    normal_opacity = opacity_keys(text, 'OpacityScalarAnimation_1_to_1_1()', 80)
    dynamic_opacity = opacity_keys(text, 'OpacityScalarAnimation_1_to_1_0()', 80)
    stem_position = shifted(animation_keys(text, 'OffsetVector2Animation_0()', 80, True), 9.375, -0.004)
    stem_scale = scale_pair(animation_keys(text, 'ScaleXScalarAnimation_2p25_to_2p25()', 80),
                            animation_keys(text, 'ScaleYScalarAnimation_2p25_to_2p25()', 80))
    layers = [
        layer(1, 'Dynamic round cap', 10, 80, path_shapes([paths[0]]), [0, 0],
              animation_keys(text, 'OffsetVector2Animation_0()', 80, True), [225, 225], opacity=dynamic_opacity),
        layer(2, 'Dynamic stem', 10, 80, path_shapes([paths[1]]), [7.5, -0.003],
              stem_position, stem_scale, opacity=dynamic_opacity),
        layer(3, 'Dynamic arrow', 10, 80, path_shapes([paths[2]]), [0, 0],
              animation_keys(text, 'OffsetVector2Animation_1()', 80, True), [225, 225], opacity=dynamic_opacity),
    ]
    for index, path in enumerate(paths):
        layers.append(layer(4 + index, 'Normal arrow %d' % index, 0, 30, path_shapes([path]),
                            [0, 0], [24, 24], [225, 225], opacity=normal_opacity))
    return document('Controls_03_Back', 80, layers)


def global_navigation(text):
    paths = [contours(text, 'Geometry_%02d()' % index) for index in range(12)]
    normal_opacity = opacity_keys(text, 'OpacityScalarAnimation_1_to_1_1()', 80)
    dynamic_opacity = opacity_keys(text, 'OpacityScalarAnimation_1_to_1_0()', 80)
    offsets = [animation_keys(text, 'OffsetVector2Animation_0()', 80, True),
               animation_keys(text, 'OffsetVector2Animation_1()', 80, True)]
    center_scale = scale_pair(animation_keys(text, 'ScaleXScalarAnimation_2p749_to_2p749()', 80),
                              animation_keys(text, 'ScaleYScalarAnimation_2p75_to_2p75()', 80))
    layers = []
    groups = [([7.5, -5], offsets[0], [275, 275]),
              ([-7.5, -5], offsets[1], [275, 275]),
              ([0.048, -5], [23.956, 29], center_scale)]
    for group_index, (anchor, position, scale) in enumerate(groups):
        for line in range(3):
            path_index = group_index * 3 + line
            dy = [-10, -4.85, 0][line]
            if group_index < 2:
                layer_position = shifted(position, 0, dy)
            else:
                layer_position = [position[0], position[1] + dy]
            layers.append(layer(len(layers) + 1, 'Dynamic %d/%d' % (group_index, line), 10, 80,
                                path_shapes([paths[path_index]]), anchor, layer_position, scale,
                                opacity=dynamic_opacity))
    static_positions = [[24.383, 24.4125, 37.75], [23.629, 24.4125, 37.75],
                        [23.872047, 24.4125, 37.75]]
    for group_index in range(3):
        for line in range(3):
            path_index = group_index * 3 + line
            position = [static_positions[group_index][0], static_positions[group_index][line]]
            layers.append(layer(len(layers) + 1, 'Normal %d/%d' % (group_index, line), 0, 30,
                                path_shapes([paths[path_index]]), [0, 0], position,
                                [274.9 if group_index == 2 else 275, 275], opacity=normal_opacity))
    if len(layers) != 18:
        raise ValueError('GlobalNavigation must have 18 shape layers')
    return document('Controls_02_Hamburger', 80, layers)


def chevron_down(text):
    paths = path_shapes([contours(text, 'Geometry()')])
    normal = animation_keys(text, 'OffsetVector2Animation_0()', 29, True)
    pressed = animation_keys(text, 'OffsetVector2Animation_1()', 29, True)
    return document('Controls_06_DownChevron', 29, [
        layer(1, 'PressedToNormal', 10, 29, paths, [0, 0], normal, [400, 400]),
        layer(2, 'PointerOverToPressed', 0, 10, paths, [0, 0], pressed, [400, 400])])


def chevron_right_down(text):
    paths = path_shapes([contours(text, 'Geometry()')], rotation=-90)
    rotation = animation_keys(text, 'RotationAngleInDegreesScalarAnimation_90_to_90()', 220)
    position = animation_keys(text, 'OffsetVector2Animation()', 220, True)
    return document('Controls_08_SideChevron', 220, [
        layer(1, 'TreeViewExpand', 0, 220, paths, [0, 0], position, [400, 400], rotation)])


def chevron_up_down(text):
    paths = path_shapes([contours(text, 'Geometry()')], stroke=True, width=1)
    rotation = animation_keys(text, 'RotationAngleInDegreesScalarAnimation_180_to_180()', 260)
    position = animation_keys(text, 'OffsetVector2Animation()', 260, True)
    return document('Controls_07_DownChevron', 260, [
        layer(1, 'DropdownRotate', 0, 260, paths, [0, 0], position, [400, 400], rotation)])


def main():
    folder = sys.argv[1]
    metadata = {}
    builders = [
        ('AnimatedFindVisualSource', find),
        ('AnimatedSettingsVisualSource', settings),
        ('AnimatedChevronDownSmallVisualSource', chevron_down),
        ('AnimatedChevronRightDownSmallVisualSource', chevron_right_down),
        ('AnimatedChevronUpDownSmallVisualSource', chevron_up_down),
        ('AnimatedBackVisualSource', back),
        ('AnimatedGlobalNavigationButtonVisualSource', global_navigation),
    ]
    for short, builder in builders:
        with open(os.path.join(folder, short + '.cpp'), encoding='utf-8-sig') as source:
            text = source.read()
        data = builder(text)
        metadata[short] = {'src': '/Assets/AnimatedVisuals/' + short + '.json', 'markers': markers(text)}
        target = os.path.join(ROOT, 'demo', 'public', 'Assets', 'AnimatedVisuals', short + '.json')
        os.makedirs(os.path.dirname(target), exist_ok=True)
        with open(target, 'w', encoding='utf-8') as out:
            json.dump(data, out, separators=(',', ':'))
            out.write('\n')
        print('%s: %d layers, %d frames' % (short, len(data['layers']), data['op']))
    generated = '// Generated by tools/animated-visuals.py from Composition C++. Do not edit.\n'
    generated += 'export const animatedVisualSources = '
    generated += json.dumps(metadata, ensure_ascii=False, indent=2) + ' as const;\n'
    generated += 'export type AnimatedVisualSourceName = keyof typeof animatedVisualSources;\n'
    with open(os.path.join(ROOT, 'demo', 'animated-visuals.generated.ts'), 'w', encoding='utf-8') as out:
        out.write(generated)


if __name__ == '__main__':
    main()