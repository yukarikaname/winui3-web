#!/usr/bin/env python3
"""Transcode the Gallery's VC-1/WMA samples to browser-native WebM, preserving both streams."""
import json
import os
import subprocess
import sys

ROOT = os.path.join(os.path.dirname(__file__), '..')
EXPECTED = {'ladybug': 12.144, 'fishes': 12.480}


def main():
    assets = sys.argv[1]
    output = os.path.join(ROOT, 'demo', 'public', 'Assets', 'SampleMedia')
    os.makedirs(output, exist_ok=True)
    for name, duration in EXPECTED.items():
        source = os.path.join(assets, name + '.wmv')
        probe = json.loads(subprocess.check_output([
            'ffprobe', '-v', 'error', '-show_entries',
            'format=duration:stream=codec_type,width,height', '-of', 'json', source,
        ], text=True))
        video = next(stream for stream in probe['streams'] if stream['codec_type'] == 'video')
        if (video['width'], video['height']) != (512, 288):
            raise ValueError(name + ': source dimensions changed')
        if abs(float(probe['format']['duration']) - duration) > 0.002:
            raise ValueError(name + ': source duration changed')
        target = os.path.join(output, name + '.webm')
        subprocess.run([
            'ffmpeg', '-v', 'error', '-y', '-i', source,
            '-c:v', 'libvpx-vp9', '-crf', '34', '-b:v', '0', '-row-mt', '1',
            '-deadline', 'good', '-cpu-used', '4', '-c:a', 'libopus', '-b:a', '96k',
            target,
        ], check=True)
        print('%s.webm: 512x288 VP9 + Opus, %.3fs source' % (name, duration))


if __name__ == '__main__':
    main()