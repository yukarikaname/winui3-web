#!/usr/bin/env python3
"""Generate the Gallery's contacts and LastName-initial groups from Contacts.txt."""
import json
import os
import sys

DEFAULT_ROOT = os.path.join(os.path.dirname(__file__), '..', '..', 'WinUI-Gallery')


def main():
    root = sys.argv[1] if len(sys.argv) > 1 else DEFAULT_ROOT
    path = os.path.join(root, 'WinUIGallery/Assets/SampleMedia/Contacts.txt')
    with open(path, encoding='utf-8-sig') as source:
        lines = [line.strip() for line in source if line.strip()]
    if len(lines) % 3:
        raise ValueError('Contacts.txt does not contain complete FirstName/LastName/Company triples')
    contacts = [
        {
            'firstName': lines[index],
            'lastName': lines[index + 1],
            'company': lines[index + 2],
            'name': lines[index] + ' ' + lines[index + 1],
        }
        for index in range(0, len(lines), 3)
    ]
    for index, contact in enumerate(contacts):
        contact['index'] = index
    groups = {}
    for contact in contacts:
        key = contact['lastName'][0].upper()
        groups.setdefault(key, []).append(contact)
    result = [{'key': key, 'items': groups[key]} for key in sorted(groups)]
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()