#!/usr/bin/env python3
"""Add the sample page and control source paths to demo/public/controls.json.

ItemPage.xaml.cs builds two links per page: the control's own source under
microsoft-ui-xaml (WinUIBaseUrl + item.SourcePath) and the gallery's sample page under
Samples/<UniqueId>/<PageType>.xaml. The second half needs the page type name, which the JSON
does not carry, so it is read from the checkout's file tree: a listing of
WinUIGallery/Samples/**/*.xaml, one path per line.

Usage: tools/samples.py samples.txt [controls.json]
"""

import json
import os
import re
import sys

ROOT = os.path.join(os.path.dirname(__file__), '..')


def main():
    listing = sys.argv[1]
    target = sys.argv[2] if len(sys.argv) > 2 else os.path.join(ROOT, 'public', 'controls.json')

    pages = {}
    with open(listing, encoding='utf-8') as source:
        for line in source:
            path = line.strip().replace('\\', '/')
            match = re.search(r'Samples/([^/]+)/([^/]+)\.xaml$', path)
            if not match:
                continue
            folder, name = match.groups()
            pages.setdefault(folder, '%s/%s' % (folder, name))

    with open(target, encoding='utf-8') as source:
        data = json.load(source)

    matched = 0
    for group in data['groups']:
        for item in group['items']:
            item['samplePage'] = pages.get(item['id'], '')
            if item['samplePage']:
                matched += 1

    with open(target, 'w', encoding='utf-8') as out:
        json.dump(data, out, ensure_ascii=False, indent=1)
        out.write('\n')

    print('sample pages matched: %d of %d' % (matched, sum(len(g['items']) for g in data['groups'])))


if __name__ == '__main__':
    main()
