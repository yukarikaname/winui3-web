#!/usr/bin/env python3
"""Generate the skin a control's XAML template describes.

The template is the visual contract: a tree of parts and the VisualStates that paint them.
This turns that into Lit CSS (and, with --json, into data a test can compare against). What it
does not generate is behaviour.

Usage: tools/component.py <Control> <theme.xaml> <CommonStyles-dir> <outdir>
"""

import json
import os
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(__file__))
import template as tpl  # noqa: E402
import theme as thm  # noqa: E402

# Template part name -> selector in the component's shadow root. An empty selector is the
# host (or, with --target, the host's control element). This is the contract between the
# generated skin and the hand-written markup; a target missing here is reported, not guessed.
PARTS = {
    'Button': {'ContentPresenter': ''},
    'HyperlinkButton': {'ContentPresenter': ''},
    'RepeatButton': {'ContentPresenter': ''},
    'ToggleButton': {'ContentPresenter': ''},
    'CheckBox': {
        'RootGrid': '', 'ContentPresenter': '',
        'NormalRectangle': '.box', 'CheckGlyph': '.box',
        'DownLevelCheckGlyph': '.dash',
    },
    'RadioButton': {
        'RootGrid': '', 'ContentPresenter': '',
        'OuterEllipse': '.ring', 'CheckOuterEllipse': '.ring-checked',
        'CheckGlyph': '.glyph', 'PressedCheckGlyph': '.pressed-glyph',
    },
    'ToggleSwitch': {
        'OuterBorder': '.track-off', 'SwitchKnobBounds': '.track-on',
        'SwitchKnobOff': '.knob-off', 'SwitchKnobOn': '.knob-on',
        'SwitchAreaGrid': '.area',
        'HeaderContentPresenter': '', 'OffContentPresenter': '', 'OnContentPresenter': '',
    },
}

# States that live in a VisualStateGroup of their own combine with CommonStates. These maps
# name the attribute or pseudo-class that turns a state on.
ACTIVATE = {
    'Normal': {}, 'Unchecked': {}, 'Off': {}, 'OffContent': {}, 'OnContent': {},
    'PointerOver': {'hover': True},
    'Pressed': {'hover': True, 'active': True},
    'Disabled': {'disabled': True},
    'Checked': {'checked': True},
    'Indeterminate': {'indeterminate': True},
    'On': {'checked': True},
    'Dragging': {'dragging': True},
}

# CheckBox packs the whole visual state into one group, so its names are used already.
SELECTORS = {
    'UncheckedNormal': ':host(:not([checked]):not([indeterminate]):not([disabled]))',
    'UncheckedPointerOver':
        ':host(:not([checked]):not([indeterminate]):not([disabled]):hover)',
    'UncheckedPressed':
        ':host(:not([checked]):not([indeterminate]):not([disabled]):active)',
    'UncheckedDisabled': ':host(:not([checked]):not([indeterminate])[disabled])',
    'CheckedNormal': ':host([checked]:not([disabled]))',
    'CheckedPointerOver': ':host([checked]:not([disabled]):hover)',
    'CheckedPressed': ':host([checked]:not([disabled]):active)',
    'CheckedDisabled': ':host([checked][disabled])',
    'IndeterminateNormal': ':host([indeterminate]:not([disabled]))',
    'IndeterminatePointerOver': ':host([indeterminate]:not([disabled]):hover)',
    'IndeterminatePressed': ':host([indeterminate]:not([disabled]):active)',
    'IndeterminateDisabled': ':host([indeterminate][disabled])',
}

CSS_PROPERTY = {
    'Background': 'background-color',
    'Fill': 'background-color',
    'Stroke': 'border-color',
    'Foreground': 'color',
    'BorderBrush': 'border-color',
    'BorderThickness': 'border-width',
    'CornerRadius': 'border-radius',
    'Padding': 'padding',
    'Opacity': 'opacity',
    'MinHeight': 'min-height',
    'Height': 'height',
    'Width': 'width',
    'Margin': 'margin',
    'HorizontalAlignment': 'justify-self',
    'BackgroundSizing': 'background-origin',
    'AnimatedIcon.State': '--winui-icon-state',
    'Glyph': '--winui-glyph',
}

# TemplateBinding names the control's own property. The component's base CSS already holds
# that value; these are the tokens it uses, so a state that resets to the binding resolves to
# the same colour instead of being reported as missing.
TEMPLATE_BINDINGS = {
    'Background': {
        'Button': 'var(--winui-button-background)',
        'RepeatButton': 'var(--winui-button-background)',
        'ToggleButton': 'var(--winui-button-background)',
    },
    'BorderBrush': {
        'Button': 'var(--winui-control-stroke-default)',
        'RepeatButton': 'var(--winui-control-stroke-default)',
        'ToggleButton': 'var(--winui-control-stroke-default)',
    },
    'Foreground': 'var(--winui-text-primary)',
}

# A gradient cannot be a colour, so it paints a different surface: fills become a
# background-image, strokes a 1px ring on the part's ::after pseudo-element.
GRADIENT_AS = {
    'Background': 'background-image',
    'Fill': 'background-image',
    'Stroke': '::after background-image',
    'BorderBrush': '::after background-image',
}
ALIGNMENT = {'Left': 'start', 'Center': 'center', 'Right': 'end', 'Stretch': 'stretch'}

TAG = {'Grid': 'div', 'Border': 'div', 'ContentPresenter': 'div', 'TextBlock': 'span',
       'Rectangle': 'span', 'Viewbox': 'div', 'StackPanel': 'div'}


def part(name):
    return name.replace(' ', '-').lower() if name else 'root'


def markup(node):
    kind = node['type']
    if kind == 'ControlTemplate':
        return ''.join(markup(child) for child in node['children'])
    tag = TAG.get(kind, 'div')
    name = node['properties'].get('name', '')
    classes = 'part ' + part(name)
    if kind == 'ContentPresenter':
        return '<' + tag + ' class="' + classes + '"><slot></slot></' + tag + '>'
    inner = ''.join(markup(child) for child in node['children'])
    return '<' + tag + ' class="' + classes + '">' + inner + '</' + tag + '>'


def template_binding(control, prop):
    value = TEMPLATE_BINDINGS.get(prop)
    if isinstance(value, dict):
        return value.get(control, 'transparent')
    if value:
        return value
    return 'transparent' if prop in ('Background', 'BorderBrush') else None


def css_value(prop, value):
    """Translate the XAML value syntax of the properties that are not colours."""
    if prop == 'BackgroundSizing':
        return {'OuterBorderEdge': 'border-box',
                'InnerBorderEdge': 'padding-box'}.get(value, value)
    if prop == 'Glyph':
        return '%04x' % ord(value) if len(value) == 1 else value
    if prop in ('Margin', 'Padding', 'BorderThickness'):
        parts = [part.strip() for part in value.split(',')]
        if len(parts) == 4:
            left, top, right, bottom = parts
            parts = [top, right, bottom, left]
        return ' '.join(with_px(part) for part in parts)
    if prop == 'CornerRadius':
        # XAML and CSS both order the four corners top-left, top-right, bottom-right,
        # bottom-left.
        return ' '.join(with_px(part.strip()) for part in value.split(','))
    if prop in ('Height', 'Width', 'MinHeight'):
        return with_px(value)
    if prop == 'HorizontalAlignment':
        return ALIGNMENT.get(value, value)
    return value


def with_px(value):
    try:
        float(value)
    except ValueError:
        return value
    return value + 'px'


def css_color(value):
    if value.startswith('gradient:'):
        _, direction, body = value.split(':', 2)
        stops = []
        for entry in body.split(';'):
            offset, colour = entry.split(':', 1)
            stops.append('%s %g%%' % (css_color(colour), float(offset) * 100))
        return 'linear-gradient(%s, %s)' % (direction, ', '.join(stops))
    if value.startswith('token:'):
        return 'var(%s)' % value[6:]
    if value.startswith('#') and len(value) == 9:
        alpha = int(value[1:3], 16) / 255
        red, green, blue = int(value[3:5], 16), int(value[5:7], 16), int(value[7:9], 16)
        return 'rgba(%d, %d, %d, %.3f)' % (red, green, blue, alpha)
    if value.startswith('#') and len(value) == 7:
        red, green, blue = int(value[1:3], 16), int(value[3:5], 16), int(value[5:7], 16)
        return 'rgba(%d, %d, %d, 1.000)' % (red, green, blue)
    return value


def declarations(control, changes, resources, theme):
    """Resolve one state's setters. Returns the CSS declarations and what could not be read."""
    found, missed = {}, []
    for change in changes:
        target, prop = change['target'], change['property']
        # A target may carry the property path instead: CheckGlyph.Margin is the Margin
        # property of the CheckGlyph part, not a part called CheckGlyph.Margin.
        if not prop and '.' in target:
            target, _, prop = target.partition('.')
        # Attached properties arrive as (controls:AnimatedIcon.State).
        if prop.startswith('(') and prop.endswith(')'):
            inner = prop[1:-1]
            prop = inner.split(':', 1)[-1] if ':' in inner else inner.rsplit('.', 1)[-1]
        css = CSS_PROPERTY.get(prop)
        if not css:
            missed.append({'target': target, 'property': prop,
                           'value': change['value'], 'reason': 'property'})
            continue
        value = change['value']
        if value.startswith('{'):
            inner = value[1:-1].split(None, 1)
            if len(inner) == 2 and inner[0] == 'TemplateBinding':
                bound = template_binding(control, prop)
                if bound is None:
                    missed.append({'target': target, 'property': prop,
                                   'value': value, 'reason': 'binding'})
                    continue
                found[css] = bound
                continue
            if len(inner) != 2 or inner[0] not in ('ThemeResource', 'StaticResource'):
                missed.append({'target': target, 'property': prop,
                               'value': value, 'reason': 'value'})
                continue
            colour = thm.resolve(resources, theme, inner[1].strip())
            if colour is None:
                missed.append({'target': target, 'property': prop,
                               'value': value, 'reason': 'unresolved'})
                continue
            if colour.startswith('gradient:'):
                css = GRADIENT_AS.get(prop)
                found[css] = css_color(colour)
            elif prop in ('BackgroundSizing', 'Glyph'):
                found[css] = css_value(prop, colour)
            else:
                found[css] = css_color(colour)
                if prop in ('BorderBrush', 'Stroke'):
                    # A solid state border must clear the base elevation ring.
                    found['::after background-image'] = 'none'
        else:
            found[css] = css_value(prop, value)
    return found, missed


def activate_from_name(name):
    """Read a packed state name such as CheckedPointerOver into its triggers."""
    rest = name.replace('Unchecked', '')
    activation = {}
    if name.startswith('Indeterminate'):
        activation['indeterminate'] = True
    elif 'Checked' in rest:
        activation['checked'] = True
    if 'PointerOver' in name or 'Pressed' in name:
        activation['hover'] = True
    if 'Pressed' in name:
        activation['active'] = True
    if 'Disabled' in name:
        activation['disabled'] = True
    return activation


def split_target(control, target):
    base = target.split('.')[0] if target else ''
    mapping = PARTS.get(control)
    if mapping is None:
        return '' if base in ('', 'ContentPresenter') else None
    return mapping.get(base)


def read_state(control, state, resources):
    return read_setters(control, state['setters'], resources)


def read_setters(control, setters, resources):
    light, dark, missed = {}, {}, []
    seen_unresolved = set()
    for target, changes in group_by_target(setters).items():
        selector = split_target(control, target)
        if selector is None:
            missed.append({'target': target, 'property': '', 'value': '',
                           'reason': 'part'})
            continue
        l_decls, l_missed = declarations(control, changes, resources, 'Light')
        d_decls, d_missed = declarations(control, changes, resources, 'Dark')
        for css, value in l_decls.items():
            part_selector = selector + '::after' if css.startswith('::after ') else selector
            key = css[len('::after '):] if css.startswith('::after ') else css
            light.setdefault(part_selector, {})[key] = value
        for css, value in d_decls.items():
            part_selector = selector + '::after' if css.startswith('::after ') else selector
            key = css[len('::after '):] if css.startswith('::after ') else css
            dark.setdefault(part_selector, {})[key] = value
        for item in l_missed + d_missed:
            key = (target, item['property'], item['value'], item['reason'])
            if key in seen_unresolved:
                continue
            seen_unresolved.add(key)
            missed.append(dict(item, target=target))
    return light, dark, missed


def group_by_target(setters):
    grouped = {}
    for setter in setters:
        grouped.setdefault(setter['target'], []).append(setter)
    return grouped


def activation_for(activation):
    attrs = ''.join('[%s]' % name for name in
                    ('checked', 'indeterminate', 'disabled', 'dragging')
                    if activation.get(name))
    pseudo = ''
    if activation.get('hover') or activation.get('active'):
        pseudo += ':hover'
    if activation.get('active'):
        pseudo += ':active'
    if pseudo and not activation.get('disabled'):
        pseudo += ':not([disabled])'
    return attrs + pseudo


def host_selector(activation, guard):
    body = activation_for(activation) + guard
    return ':host(' + body + ')' if body else ':host'


def scenario_name(names):
    extra = [name for name in names if name not in ('Normal', 'Unchecked', 'Off',
                                                    'OffContent', 'OnContent')]
    return ''.join(extra) if extra else 'Normal'


DEFAULT_COLOURS = ('Background', 'BorderBrush', 'Fill', 'Stroke', 'Foreground')


def defaults(node, out):
    """The colours a named part starts with, before any VisualState runs."""
    name = node['properties'].get('name')
    if name:
        for prop in DEFAULT_COLOURS:
            if prop in node['properties']:
                out.append({'target': name, 'property': prop,
                            'value': node['properties'][prop]})
    for child in node['children']:
        defaults(child, out)
    return out


BASE_BORDER = {
    'Button': 'ButtonBorderBrush',
    'RepeatButton': 'RepeatButtonBorderBrush',
    'ToggleButton': 'ToggleButtonBorderBrush',
}


def build_states(control, states, resources, tree=None):
    groups = {}
    for state in states:
        groups.setdefault(state['group'] or 'VisualStates', []).append(state)
    base = defaults(tree, []) if tree else []
    # The control's own BorderBrush is a TemplateBinding on the presenter, so the template
    # defaults cannot see it. The button family defaults to an elevation gradient; put it on
    # the same ::after ring the states use, otherwise the base edge is a flat stroke.
    key = BASE_BORDER.get(control)
    if key:
        base = [item for item in base
                if not (item['property'] == 'BorderBrush'
                        and 'TemplateBinding' in item['value'])]
        gradient = thm.resolve(resources, 'Light', key)
        if gradient and gradient.startswith('gradient:'):
            base.append({'target': 'ContentPresenter', 'property': 'BorderBrush',
                         'value': '{ThemeResource ' + key + '}'})
    base_light, base_dark, base_missed = read_setters(control, base, resources)
    read = {}
    for state in states:
        read[state['name']] = read_state(control, state, resources)
    visual = [name for name, members in groups.items()
              if any(read[m['name']][0] or read[m['name']][1] or ACTIVATE.get(m['name'])
                     for m in members)]
    if not visual:
        return []
    if len(visual) == 1:
        combos = [{visual[0]: state} for state in groups[visual[0]]]
    else:
        combos = [{}]
        for name in visual:
            combos = [dict(combo, **{name: state}) for combo in combos
                      for state in groups[name]]
    entries, seen, missed_all = [], set(), []
    for combo in combos:
        ordered = [name for name in visual if name != 'CommonStates']
        ordered += [name for name in visual if name == 'CommonStates']
        names = [combo[name]['name'] for name in ordered]
        if len(visual) == 1:
            name = names[0]
        else:
            name = scenario_name(names)
        activation = {}
        light = {key: dict(value) for key, value in base_light.items()}
        dark = {key: dict(value) for key, value in base_dark.items()}
        missed = list(base_missed)
        for group_name in ordered:
            state = combo[group_name]
            if len(visual) == 1:
                activation.update(activate_from_name(state['name']))
            else:
                activation.update(ACTIVATE.get(state['name'], {}))
            s_light, s_dark, s_missed = read[state['name']]
            for selector, decls in s_light.items():
                light.setdefault(selector, {}).update(decls)
            for selector, decls in s_dark.items():
                dark.setdefault(selector, {}).update(decls)
            missed.extend(s_missed)
        if not light and not dark:
            continue
        if visual == 1 or len(combos) == 1 or len(visual) == 1:
            selector = SELECTORS.get(name)
        else:
            selector = None
        signature = json.dumps([light, dark, activation], sort_keys=True)
        if signature in seen:
            continue
        seen.add(signature)
        if selector is None:
            selector = host_selector(activation, '')
        entry = {'name': name, 'selector': selector, 'activate': activation,
                 'parts': {}, 'unresolved': missed}
        for selector_name in sorted(set(light) | set(dark)):
            pair = {'light': light.get(selector_name, {}),
                    'dark': dark.get(selector_name, {})}
            if not pair['light'] and not pair['dark']:
                continue
            entry['parts'][selector_name] = pair
        if not entry['parts']:
            continue
        entries.append(entry)
        missed_all.extend(missed)
    return entries


def main():
    control, theme_file, common, outdir = sys.argv[1:5]
    guard = sys.argv[sys.argv.index('--guard') + 1] if '--guard' in sys.argv else ''
    target = sys.argv[sys.argv.index('--target') + 1] if '--target' in sys.argv else ''
    import xml.etree.ElementTree as ET

    root = ET.parse(theme_file).getroot()
    style = next(
        (c for c in root.iter() if tpl.local(c.tag) == 'Style'
         and c.attrib.get('TargetType', '').split(':')[-1] == control
         and any(tpl.local(s.tag) == 'Setter' and s.attrib.get('Property') == 'Template'
                 for s in c)),
        None,
    )
    if style is None:
        raise SystemExit('no template for ' + control)
    template = next(n for n in style.iter() if tpl.local(n.tag) == 'ControlTemplate')
    data = {'tree': tpl.tree(template), 'states': tpl.states(template)}
    generic = os.path.join(os.path.dirname(common), '..', '..', 'dxaml', 'xcp', 'dxaml',
                           'themes', 'generic.xaml')
    resources = thm.collect([common, generic] if os.path.exists(generic) else [common])
    states = build_states(control, data['states'], resources, data['tree'])

    if '--json' in sys.argv:
        print(json.dumps({'control': control, 'states': states}, indent=1))
        return

    rules = []
    for state in states:
        selector = SELECTORS.get(state['name'])
        if selector is None:
            activation = dict(state['activate'])
            selector = host_selector(activation, guard)
        elif guard:
            close = selector.rfind(')')
            selector = selector[:close] + guard + selector[close:]
        for part_selector, pair in state['parts'].items():
            light, dark = pair['light'], pair['dark']
            target_selector = selector + ((' ' + target) if target else '')
            if part_selector.startswith('::'):
                target_selector += part_selector
            elif part_selector:
                target_selector += ' ' + part_selector
            label = state['name'] + (' ' + part_selector if part_selector else '')
            body = ''.join('\n  %s: %s;' % (css, value) for css, value in light.items())
            if not body:
                continue
            rules.append('/* %s */\n%s {%s\n}' % (label, target_selector, body))
            dark_items = [(css, value) for css, value in dark.items()
                          if light.get(css) != value]
            if dark_items:
                # base.ts mirrors the document theme onto the host, so no light-dark() and no
                # :host-context(); both are engine-dependent.
                dark_body = ''.join('\n  %s: %s;' % (css, value)
                                    for css, value in dark_items)
                # :where() keeps the dark rule at the base state's specificity; otherwise the
                # extra attribute would outrank a later, more specific checked state.
                dark_selector = ':where(:host([data-theme="dark"]))' + target_selector
                rules.append('/* %s dark */\n%s {%s\n}' % (label, dark_selector, dark_body))
    css = '\n\n'.join(rules)
    markup_text = markup(data['tree'])

    os.makedirs(outdir, exist_ok=True)
    kebab = __import__('re').sub(r'(?<!^)(?=[A-Z])', '-', control).lower()
    name = kebab + ('.generated.ts' if '--styles-only' in sys.argv else '.ts')
    path = os.path.join(outdir, name)
    with open(path, 'w', encoding='utf-8') as out:
        out.write('// Generated by tools/component.py from %s. Do not edit.\n'
                  % os.path.basename(theme_file))
        out.write('import { css%s } from "lit";\n\n'
                  % (', html' if '--styles-only' not in sys.argv else ''))
        if '--styles-only' not in sys.argv:
            out.write('export const template = html\x60%s\x60;\n\n' % markup_text)
            out.write('export const templateStyles = css\x60\n%s\n\x60;\n' % css)
        else:
            out.write('export const generatedStyles = css\x60\n%s\n\x60;\n' % css)
    print(path)


if __name__ == '__main__':
    main()
