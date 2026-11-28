#!/usr/bin/env python3
"""Turn the Gallery's own catalogue into the data the demo navigates.

The Gallery keeps its pages in SampleSupport/Data/ControlInfoData.json: the groups shown in
the navigation pane and, per page, the title, subtitle, illustration and description. That
file ships with the MIT-licensed app, so the demo uses it verbatim instead of inventing
titles, and copies the illustrations it references.

Usage: tools/controls.py ControlInfoData.json Assets/ControlImages > demo/public/controls.json
"""
import json
import os
import shutil
import sys


def slug(name):
    stem = os.path.splitext(name)[0]
    return ''.join(c.lower() if c.isalnum() else '-' for c in stem).strip('-')


def main():
    source = sys.argv[1] if len(sys.argv) > 1 else 'ControlInfoData.json'
    images = sys.argv[2] if len(sys.argv) > 2 else 'Assets/ControlImages'
    out_dir = os.path.join(os.path.dirname(__file__), '..', 'public', 'assets', 'controls')
    os.makedirs(out_dir, exist_ok=True)

    data = json.load(open(source, encoding='utf-8-sig'))
    groups = []
    for group in data['Groups']:
        items = []
        for item in group.get('Items', []):
            path = item.get('ImagePath') or ''
            name = os.path.basename(path)
            target = None
            if name and os.path.exists(os.path.join(images, name)):
                target = slug(name) + os.path.splitext(name)[1].lower()
                shutil.copyfile(os.path.join(images, name), os.path.join(out_dir, target))
                target = '/assets/controls/' + target
            items.append({
                'id': item['UniqueId'],
                'title': item['Title'],
                'subtitle': item.get('Subtitle', ''),
                'description': item.get('Description', ''),
                'tags': item.get('Tags', []),
                'isExperimental': bool(item.get('IsExperimental', False)),
                'isNew': bool(item.get('IsNew', False)),
                'controlSource': item.get('SourcePath', ''),
                'apiNamespace': item.get('ApiNamespace', ''),
                'baseClasses': item.get('BaseClasses', []),
                'docs': item.get('Docs', []),
                'image': target,
            })
        groups.append({
            'id': group['UniqueId'],
            'title': group['Title'],
            'section': bool(group.get('IsSpecialSection')),
            'items': items,
        })

    json.dump({'groups': groups}, sys.stdout, ensure_ascii=False, indent=1)
    sys.stdout.write('\n')


if __name__ == '__main__':
    main()
