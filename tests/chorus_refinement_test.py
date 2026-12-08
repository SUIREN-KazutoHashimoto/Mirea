"""Synthetic regressions for the in-memory chorus decoder. No model weights needed."""
from pathlib import Path
import sys
import unittest

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "ai"))
from chorus_refinement import Region, _beat_features, _project_starts, refine_choruses

LABELS = ["start", "end", "intro", "outro", "break", "bridge", "inst", "solo", "verse", "chorus"]


def timeline(*rows):
    return [{"start": a, "end": b, "label": label} for a, b, label in rows]


def choruses(segments):
    return [(s["start"], s["end"]) for s in segments if s["label"] == "chorus"]


def decode(segments, windows, beats=()):
    duration = segments[-1]["end"]
    frames = int(np.ceil(100 * duration))
    function = np.zeros((10, frames), dtype=np.float32)
    function[8] = 1
    votes = np.zeros(frames, dtype=np.float64)
    for a, b in windows:
        section = slice(round(a * 100), round(b * 100))
        function[9, section] = 0.95
        function[8, section] = 0.05
        votes[section] = 1
    specs = np.zeros((4, frames, 2), dtype=np.float32)
    return refine_choruses(segments, function, votes, np.array(beats), specs, duration, LABELS)


class ChorusTests(unittest.TestCase):
    def assert_contiguous(self, segments, duration):
        self.assertEqual(segments[0]["start"], 0)
        self.assertEqual(segments[-1]["end"], duration)
        for index, segment in enumerate(segments):
            self.assertGreater(segment["end"], segment["start"])
            self.assertIn(segment["label"], LABELS)
            if index:
                self.assertEqual(segments[index - 1]["end"], segment["start"])
                self.assertNotEqual(segments[index - 1]["label"], segment["label"])

    def test_split_votes_form_one_interval_without_changing_far_endpoint(self):
        base = timeline((0, 15, "verse"), (15, 55, "chorus"), (55, 70, "outro"))
        result, old = decode(base, [(18, 32), (38, 49)])
        self.assertEqual(choruses(result), [(15, 55)])
        self.assertEqual(len(old["pilot"]), 2)
        self.assertEqual(old["application"], [{"start": 15, "end": 55}])
        self.assert_contiguous(result, 70)

    def test_close_vote_updates_both_boundaries_with_one_to_one_duration(self):
        base = timeline((0, 10, "verse"), (10, 29, "chorus"), (29, 45, "solo"))
        result, old = decode(base, [(11, 30)])
        self.assertEqual(choruses(result), [(old["pilot"][0]["start"], old["pilot"][0]["end"])])
        self.assertGreater(choruses(result)[0][0], 10.5)
        self.assertGreater(choruses(result)[0][1], 29.5)
        self.assert_contiguous(result, 45)

    def test_unsupported_coarse_chorus_is_reclassified_and_absence_remains_empty(self):
        base = timeline((0, 15, "intro"), (15, 28, "chorus"), (28, 35, "outro"))
        result, old = decode(base, [])
        self.assertEqual(choruses(result), [])
        self.assertEqual(result[1]["label"], "verse")
        self.assertEqual(old["application"], [{"start": 15, "end": 28}])
        plain = timeline((0, 20, "inst"))
        self.assertEqual(decode(plain, [])[0], plain)

    def test_short_supported_chorus_and_singleton(self):
        short = timeline((0, 10, "verse"), (10, 14, "chorus"), (14, 25, "outro"))
        result, old = decode(short, [(10, 14)])
        self.assertEqual(result, short)
        self.assertEqual(old["pilot"], [])
        self.assertEqual(choruses(decode(short, [])[0]), [])

    def test_unclaimed_vote_can_recover_chorus_across_structure_boundary(self):
        base = timeline((0, 20, "intro"), (20, 37.004, "solo"))
        result, old = decode(base, [(14, 27)])
        self.assertEqual(len(choruses(result)), 1)
        self.assertEqual(old["application"], [])
        self.assert_contiguous(result, 37.004)

    def test_audio_ending_clamps_last_frame(self):
        base = timeline((0, 10, "verse"), (10, 20.003, "chorus"))
        result, old = decode(base, [(10, 21)])
        self.assertEqual(old["pilot"][0]["end"], 20.003)
        self.assert_contiguous(result, 20.003)

    def test_one_vote_cannot_support_two_structural_choruses(self):
        # A single vote covers both structural intervals. Assign it once.
        base = timeline((0, 8, "verse"), (8, 22, "chorus"), (22, 24, "bridge"),
                        (24, 33, "chorus"), (33, 40, "outro"))
        result, old = decode(base, [(11, 32)])
        self.assertEqual(len(choruses(result)), 1)
        self.assertEqual(len(old["application"]), 2)
        self.assert_contiguous(result, 40)

    def test_normalized_beat_features_are_finite_on_silence(self):
        x = np.zeros((4, 1400, 3), dtype=np.float32)
        features = _beat_features(x, np.arange(0.25, 13, 0.4))
        self.assertTrue(np.isfinite(features).all())
        self.assertTrue((features == 0).all())

    def lag_case(self, repeats):
        clocks = np.arange(300) * 0.4 + 0.25
        features = np.random.default_rng(421).normal(size=(299, 64))
        features /= np.linalg.norm(features, axis=1, keepdims=True)
        for index in repeats:
            features[index:index + 38] = features[38:76]
        regions = [Region(15.45, 45, 15.45, 45, 0.9),
                   Region(53.05, 90, 53.05, 90, 0.6)]
        _project_starts(regions, clocks, features)
        self.assertEqual([r.end for r in regions], [45, 90])
        return [r.start for r in regions]

    def test_consensus_lag_moves_start_but_retains_end(self):
        self.assertEqual(self.lag_case([160]), [15.45, 64.25])

    def test_missing_or_tied_lag_keeps_original_start(self):
        self.assertEqual(self.lag_case([]), [15.45, 53.05])
        self.assertEqual(self.lag_case([145, 185]), [15.45, 53.05])


if __name__ == "__main__":
    unittest.main()
