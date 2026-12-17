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
    return {'i': incoming, 'o': outgoing, 'v': vertices, 'c': True}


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


def group(shapes):
    transform = {'ty': 'tr', 'a': {'a': 0, 'k': [0, 0]}, 'p': {'a': 0, 'k': [0, 0]},
                 's': {'a': 0, 'k': [100, 100]}, 'r': {'a': 0, 'k': 0}, 'o': {'a': 0, 'k': 100}}
    return {'ty': 'gr', 'it': shapes + [transform]}


def path_shapes(paths, stroke=False):
    # completeData converts controls in place; each state layer needs independent paths.
    shapes = [{'ty': 'sh', 'ks': {'a': 0, 'k': copy.deepcopy(path)}} for path in paths]
    paint = {'ty': 'st' if stroke else 'fl', 'c': {'a': 0, 'k': [0, 0, 0, 1]},
             'o': {'a': 0, 'k': 100}, 'r': 1}
    if stroke:
        paint.update({'w': {'a': 0, 'k': 2.5}, 'lc': 2, 'lj': 2})
    shapes.append(paint)
    return [group(shapes)]


def layer(index, name, ip, op, shapes, anchor, position, scale, rotation=0, opacity=100):
    return {'ddd': 0, 'ind': index, 'ty': 4, 'nm': name, 'sr': 1,
        'ks': {'o': {'a': 0, 'k': opacity}, 'r': animated(rotation),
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


def main():
    folder = sys.argv[1]
    metadata = {}
    for short, builder in [('AnimatedFindVisualSource', find), ('AnimatedSettingsVisualSource', settings)]:
        with open(os.path.join(folder, short + '.cpp'), encoding='utf-8-sig') as source:
            text = source.read()
        data = builder(text)
        metadata[short] = {'src': 'Assets/AnimatedVisuals/' + short + '.json', 'markers': markers(text)}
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