#!/usr/bin/env python3
"""Restore the mixed-content text the XBF dump strips from sample pages.

The dump keeps a Run's Text only when the Run carries attributes of its own; raw text
nodes and the text of plain Bold/Italic/Underline/Span/Hyperlink content are dropped --
GridViewPage.xaml:128-130's paragraph reaches the dump as a lone LineBreak, and the
ItemsView page's RichTextBlock keeps four empty Bolds. The generator walks the gallery's
page XAML and rebuilds every TextBlock and RichTextBlock paragraph whose content is
mixed (text beside inline elements), emitting the trees as XbfNodes the demo patcher
renders with renderInline.

Whitespace follows the XAML parser's collapsing: a whitespace run around a source
newline is structural and disappears, a same-line run collapses to one space, and a
space survives next to an inline element but not next to a LineBreak or a block edge.

Usage: tools/mixed-text.py <page>=<Page.xaml> [...]
       (page is the catalog id; output goes to demo/mixed-text.generated.ts)
"""

import os
import re
import sys
import xml.etree.ElementTree as ET

ROOT = os.path.join(os.path.dirname(__file__), '..')

INLINE = {'Run', 'Span', 'Bold', 'Italic', 'Underline', 'Hyperlink', 'LineBreak'}
# Attributes the dump keeps on a Run (and the generator carries through when present).
ATTRS = ('FontFamily', 'FontWeight', 'FontStyle', 'FontSize', 'Foreground', 'NavigateUri', 'Text')


def local(tag):
    return tag.split('}')[-1] if '}' in tag else tag


XML_SPACE = '{http://www.w3.org/XML/1998/namespace}space'


def contentful(piece):
    if piece[0] == 'node':
        return local(piece[1].tag) in INLINE
    return piece[1].strip() != ''


def is_break(piece):
    return piece[0] == 'node' and local(piece[1].tag) == 'LineBreak'


def segments(element, preserve=False, at_start=True, at_end=True):
    """The element's mixed content as a list of ('node', XbfNode).

    A text chunk loses its edge spaces only where XAML does: at the block's own edges,
    beside a LineBreak, or -- through the at_start/at_end context -- at the start or end
    of the whole block when nothing contentful precedes or follows inside the nesting.
    xml:space="preserve" (the MapControl page's Span) keeps every chunk as written.
    """
    if element.get(XML_SPACE) == 'preserve':
        preserve = True
    pieces = []
    if element.text is not None:
        pieces.append(('text', element.text))
    for child in element:
        pieces.append(('node', child))
        if child.tail is not None:
            pieces.append(('text', child.tail))

    out = []
    for index, piece in enumerate(pieces):
        if piece[0] == 'node':
            node = piece[1]
            name = local(node.tag)
            if name not in INLINE:
                continue
            before = any(contentful(p) for p in pieces[:index])
            after = any(contentful(p) for p in pieces[index + 1:])
            built = {'t': name, 'p': {}, 'c': []}
            for attr in ATTRS:
                if node.get(attr) is not None:
                    built['p'][attr] = node.get(attr)
            nested = segments(node, preserve, at_start and not before, at_end and not after)
            if nested:
                built['p']['Inlines'] = [item for _, item in nested]
            out.append(('node', built))
        else:
            raw = piece[1]
            if preserve:
                value = raw
            else:
                prev = pieces[index - 1] if index > 0 else None
                nxt = pieces[index + 1] if index < len(pieces) - 1 else None
                value = re.sub(r'\s+', ' ', raw)
                if (index == 0 and at_start) or (prev is not None and is_break(prev)):
                    value = value.lstrip(' ')
                if (index == len(pieces) - 1 and at_end) or (nxt is not None and is_break(nxt)):
                    value = value.rstrip(' ')
            if value:
                # Restored marks the Run as rebuilt from a raw text node: the dump never
                # carried it, so the patcher's fingerprint must not expect it on the block.
                # Explicit Run elements keep their Text attribute and are not marked.
                out.append(
                    ('node', {'t': 'Run', 'p': {'Text': value, 'Restored': '1'}, 'c': []})
                )
    return out


def full_text(nodes):
    text = ''
    for node in nodes:
        if node.get('t') == 'LineBreak':
            continue
        if node.get('p', {}).get('Text'):
            text += node['p']['Text']
        text += full_text(node.get('p', {}).get('Inlines', []))
    return text


def mixed_blocks(page_root):
    """Every TextBlock and RichTextBlock paragraph with mixed content, in order."""
    found = []
    for element in page_root.iter():
        name = local(element.tag)
        if name == 'TextBlock':
            inline_kids = [c for c in element if local(c.tag) in INLINE]
            if inline_kids and element.text and element.text.strip():
                pass  # text beside inlines: mixed by definition
            if not inline_kids:
                continue
            built = segments(element)
            if built:
                found.append({'t': 'TextBlock', 'p': {'Inlines': [n for _, n in built]}, 'c': []})
        elif name == 'Paragraph':
            built = segments(element)
            if built:
                found.append({'t': 'Paragraph', 'p': {'Inlines': [n for _, n in built]}, 'c': []})
    return found


def main():
    pages = {}
    for arg in sys.argv[1:]:
        page, path = arg.split('=', 1)
        tree = ET.parse(path)
        blocks = mixed_blocks(tree.getroot())
        if blocks:
            pages[page] = blocks
    lines = [
        '// Generated by tools/mixed-text.py from the gallery page XAML. Do not edit.',
        '// The dump keeps a Run\'s Text only when the Run carries attributes; raw text',
        '// nodes and plain Bold/Italic/Underline/Span/Hyperlink content are stripped, so',
        '// these trees restore what the dump lost. The patcher matches them to the',
        '// rendered blocks by document order and replaces only mismatched ones.',
        'import type { XbfNode } from "./xaml/node.js";',
        '',
        'export const mixedTextPages: Record<string, XbfNode[]> = {',
    ]
    for page, blocks in pages.items():
        lines.append('  %s: [' % page)
        for block in blocks:
            lines.append('    %s,' % quote_node(block))
        lines.append('  ],')
    lines += ['};', '']
    out = os.path.join(ROOT, 'demo', 'mixed-text.generated.ts')
    with open(out, 'w', encoding='utf-8') as target:
        target.write('\n'.join(lines))
    print('pages: %d, blocks: %d -> demo/mixed-text.generated.ts'
          % (len(pages), sum(len(b) for b in pages.values())))


def quote_node(node):
    """One XbfNode as a compact TS object literal."""
    parts = []
    for key in ('t', 'p', 'c'):
        if key == 't':
            parts.append('t: %s' % ts(node['t']))
        elif key == 'p':
            parts.append('p: %s' % quote_props(node['p']))
        else:
            parts.append('c: []')
    return '{ %s }' % ', '.join(parts)


def quote_props(props):
    parts = []
    for key, value in props.items():
        if key == 'Inlines':
            parts.append('Inlines: [%s]' % ', '.join(quote_node(n) for n in value))
        else:
            parts.append('%s: %s' % (key, ts(str(value))))
    return '{ %s }' % ', '.join(parts) if parts else '{}'


def ts(value):
    return '"%s"' % value.replace('\\', '\\\\').replace('"', '\\"')


if __name__ == '__main__':
    main()
