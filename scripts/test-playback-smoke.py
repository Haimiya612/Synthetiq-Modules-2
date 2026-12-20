#!/usr/bin/env python3
"""Unit controls for grading the known 8-second fixture; no I/O beyond import."""
import importlib.util
import pathlib
import unittest

spec = importlib.util.spec_from_file_location("smoke", pathlib.Path(__file__).with_name("playback-smoke.py"))
smoke = importlib.util.module_from_spec(spec)
spec.loader.exec_module(smoke)


class FixtureWindow(unittest.TestCase):
    source = list(range(192))

    def test_seek_proves_both_tracks_and_correct_moment(self):
        grade = lambda frames, samples: smoke.grade(frames, samples, self.source, True)["status"]
        self.assertEqual(grade(self.source[120:168], 96000), "PASS")
        self.assertEqual(grade(self.source[120:167], 96000), "PASS")
        for frames, samples in (([], 0), ([], 96000), (self.source[120:168], 0),
                                (self.source[:48], 96000), (self.source[120:138], 96000)):
            with self.subTest(frames=len(frames), samples=samples):
                self.assertEqual(grade(frames, samples), "FAIL")

    def test_eof_needs_the_entire_source(self):
        grade = lambda frames, samples: smoke.grade(frames, samples, self.source, False)["status"]
        self.assertEqual(grade(self.source, 384000), "PASS")
        self.assertEqual(grade(self.source, 385024), "PASS")
        self.assertEqual(grade(self.source[:-48], 384000), "FAIL")
        self.assertEqual(grade(self.source[:-1] + [0], 384000), "FAIL")
        self.assertEqual(grade(self.source, 96000), "FAIL")


if __name__ == "__main__":
    unittest.main()
