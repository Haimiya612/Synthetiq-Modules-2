#!/usr/bin/env python3
"""Offline packager preflight regression. No subprocess, fixture file or network."""
import copy
import importlib.util
import pathlib
import sys
import unittest
from unittest.mock import patch

sys.dont_write_bytecode = True
HERE = pathlib.Path(__file__)
spec = importlib.util.spec_from_file_location('packager', HERE.with_name('package-media.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

BASE = {'format': {'format_name': 'matroska,webm'}, 'streams': [
    {'index': 0, 'codec_type': 'video', 'codec_name': 'h264', 'pix_fmt': 'yuv420p', 'height': 720},
    {'index': 1, 'codec_type': 'audio', 'codec_name': 'aac', 'tags': {'language': 'jpn'}},
    {'index': 2, 'codec_type': 'subtitle', 'codec_name': 'subrip', 'tags': {'language': 'eng'}},
]}

class MediaPreflightTest(unittest.TestCase):
    def test_unsupported_tracks_fail_before_packet_hash_or_stage(self):
        cases = [
            ('source codec', 0, {'codec_name': 'hevc'}, 2, 'Only single H.264'),
            ('video pixel format', 0, {'pix_fmt': 'yuv420p10le'}, 2, 'Only single H.264'),
            ('audio codec', 1, {'codec_name': 'opus'}, 2, 'Only single H.264'),
            ('audio language absent', 1, {'tags': {}}, 2, 'Selected audio language'),
            ('bitmap subtitle', 2, {'codec_name': 'hdmv_pgs_subtitle'}, 2, 'supported text track'),
            ('styled subtitle', 2, {'codec_name': 'ass'}, 2, 'supported text track'),
            ('subtitle language absent', 2, {'tags': {}}, 2, 'supported text track'),
            ('subtitle index points to audio', 2, {}, 1, 'supported text track'),
        ]
        for label, track, patch_track, subtitle_index, error in cases:
            with self.subTest(case=label):
                info = copy.deepcopy(BASE)
                info['streams'][track].update(patch_track)
                with (patch.object(m.pathlib.Path, 'resolve', return_value=pathlib.Path('/fixture/source.mkv')),
                      patch.object(m.pathlib.Path, 'is_file', return_value=True),
                      patch.object(m.pathlib.Path, 'exists', return_value=False),
                      patch.object(m.pathlib.Path, 'is_symlink', return_value=False),
                      patch.object(m.pathlib.Path, 'mkdir') as mkdir,
                      patch.object(m, 'probe', return_value=info) as probe,
                      patch.object(m, 'packet_hash') as hash_packets,
                      patch.object(m, 'run') as run):
                    with self.assertRaisesRegex(ValueError, error):
                        m.package('/fixture/source.mkv', '/fixture/output', 'title', 'ep-1', 1, 'sub', 1, 'jpn',
                                  subtitle_index)
                probe.assert_called_once_with(pathlib.Path('/fixture/source.mkv'))
                hash_packets.assert_not_called()
                run.assert_not_called()
                mkdir.assert_not_called()

if __name__ == '__main__':
    unittest.main(verbosity=2)
