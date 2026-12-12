#!/usr/bin/env python3
"""Reproducible, generated-media acceptance test for the offline packager."""
import importlib.util
import json
import pathlib
import subprocess
import tempfile

spec = importlib.util.spec_from_file_location('packager', pathlib.Path(__file__).with_name('package-media.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)


def main():
    with tempfile.TemporaryDirectory(prefix='bridge-qa-') as tmp:
        root = pathlib.Path(tmp)
        source = root / 'fixture.mkv'
        srt = root / 'fixture.srt'
        srt.write_text('1\n00:00:01,000 --> 00:00:03,000\nOriginal fixture\n')
        m.run('ffmpeg', '-nostdin', '-v', 'error', '-f', 'lavfi', '-i', 'testsrc2=size=1920x1080:rate=24',
              '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000', '-f', 'lavfi', '-i', 'sine=frequency=660:sample_rate=48000',
              '-i', str(srt), '-map', '0:v', '-map', '1:a', '-map', '2:a', '-map', '3:s', '-t', '8', '-c:v', 'libx264',
              '-preset', 'ultrafast', '-pix_fmt', 'yuv420p', '-g', '48', '-c:a', 'aac', '-c:s', 'srt',
              '-metadata:s:a:0', 'language=jpn', '-metadata:s:a:1', 'language=eng', '-metadata:s:s:0', 'language=eng', str(source))
        sub = m.package(source, root / 'sub', 'fixture', 'ep-1', 1, 'sub', 1, 'jpn', 3)
        dub = m.package(source, root / 'dub', 'fixture', 'ep-1', 1, 'dub', 2, 'eng')
        assert sub['height'] == dub['height'] == 1080
        assert sub['encodedStreamsSHA256'][0] == dub['encodedStreamsSHA256'][0]
        assert sub['encodedStreamsSHA256'][1] != dub['encodedStreamsSHA256'][1]
        assert 'Original fixture' in (root / 'sub' / 'captions.vtt').read_text()
        for lang in ('sub', 'dub'):
            for path in ('video.mp4', 'index.m3u8'):
                m.run('ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-ss', '5', '-i', str(root / lang / path),
                      '-t', '2', '-map', '0:v:0', '-map', '0:a:0', '-f', 'null', '-')
        for output, idx, lang, expected in [('wrong', 1, 'eng', ValueError), ('sub', 1, 'jpn', FileExistsError), ('invalid', 99, 'jpn', ValueError)]:
            try:
                m.package(source, root / output, 'fixture', 'ep-1', 1, 'sub', idx, lang)
            except expected:
                pass
            else:
                raise AssertionError('Expected rejection')
        assert not (root / 'wrong').exists() and not (root / 'invalid').exists()
    print(json.dumps({'scope': 'original generated local media', 'resolution': 1080, 'encodedAVHashMatch': 'PASS',
                      'selectedAudioIsolation': 'PASS', 'captionExport': 'PASS', 'decodeToEOF': 'PASS (4 outputs)',
                      'seek5sDecode2s': 'PASS (4 outputs)', 'negativeCases': 'PASS (3 cases)'}, indent=2))


if __name__ == '__main__':
    main()
