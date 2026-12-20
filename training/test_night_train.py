"""Run with python -B -m unittest training.test_night_train.

Only split counts and disjointness use source metadata. Every experiment uses
an isolated temporary directory, synthetic counts and no design generation.
"""
from contextlib import ExitStack
from copy import deepcopy
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest
from unittest.mock import patch
from unicodedata import normalize

from training import night_train as night


class SourceTests(unittest.TestCase):
    def test_independent_briefs_subjects_and_paint(self):
        old, extra = night.sources()
        self.assertEqual(sum(len(rows) for rows, _ in old), 231)
        self.assertEqual([(len(rows), len(styles)) for rows, styles in extra],
                         [(72, 18), (36, 9), (12, 3), (12, 3), (12, 3)])
        seen = [set(), set(), set()]
        for rows, styles in old + extra:
            for field, column in enumerate((0, 6)):
                for row in rows:
                    seen[field].add(normalize("NFC", " ".join(row[column].split())))
            for style in styles:
                seen[2].add(tuple(style[k].upper() for k in ("bg", "ink", "accent")))
        self.assertEqual(list(map(len, seen)), [375, 375, 92])


class SyntheticTrainingTests(unittest.TestCase):
    def setUp(self):
        stack = ExitStack()
        self.addCleanup(stack.close)
        self.folder = Path(stack.enter_context(TemporaryDirectory()))
        self.calibration = [[90, 10], [20, 80], [0, 0]]
        benchmark = {"groups": {"a": ["first"], "b": ["second"]},
                     "counts": self.calibration}
        initial = [[5000, 5000], [5000, 5000], [5000, 5000]]
        stack.enter_context(patch.multiple(
            night.a, BASE="synthetic", INITIAL=initial,
            ROWS=[("first", "0"), ("second", "0"), ("unknown", "0")],
            benchmark=lambda: benchmark, supported=lambda: (True, True, False)))
        self.exercises = stack.enter_context(patch.object(
            night, "exercises", return_value=(self.calibration, "fixture", 24)))
        self.base = {"base": "synthetic", "run": "1", "rows": deepcopy(initial)}
        self.good = {"base": "synthetic", "run": "2",
                     "rows": [[6000, 4000], [4000, 6000], [5000, 5000]]}
        self.state = night.start(self.folder, self.base, self.calibration, "synthetic")
        self.state.update(epochs=32, best=self.good)
        self.cohort = object()

    def checkpoint(self, index=1):
        night.checkpoint(self.folder, index, self.state, self.base, self.cohort)
        return night.read(self.folder / f"stage-{index}.json")

    def test_fit_requires_both_development_and_calibration_support(self):
        # Validation opposes a move on the second group. The third condition
        # is not supported even though it is frequent in this synthetic batch.
        counts = [[90, 10], [20, 80], [90, 10]]
        dev = [[90, 10], [95, 5], [90, 10]]
        candidate = night.fit(counts, 1, self.base, dev, self.base)
        self.assertTrue(night.a.improved(self.base, candidate))
        self.assertGreater(candidate["rows"][0][0], 5000)
        self.assertEqual(candidate["rows"][1:], self.base["rows"][1:])
        reversed_counts = [[10, 90], [90, 10], [90, 10]]
        rejected = night.fit(reversed_counts, 2, self.base, reversed_counts, candidate)
        self.assertEqual(rejected, candidate)
        self.exercises.assert_not_called()

    def test_checkpoint_cannot_reuse_cohort_after_model_changes(self):
        first = self.checkpoint()
        self.assertTrue(first["eligible"])
        self.assertEqual(first["model"], night.sha(self.good))
        self.state.update(epochs=40, best=dict(self.good, run="3"))
        self.assertEqual(self.checkpoint(), first)
        self.exercises.assert_called_once_with([self.cohort], " / probe-1")

    def test_restart_uses_original_frozen_candidate(self):
        frozen = {"epochs": 20, "packet": self.good}
        night.save(self.folder / "frozen-2.json", frozen)
        self.state["best"] = dict(self.good, run="4")
        result = self.checkpoint(2)
        self.assertEqual(result["model"], night.sha(frozen["packet"]))
        self.assertEqual(result["epochs"], 20)

    def test_invalid_frozen_model_never_probes(self):
        broken = deepcopy(self.good)
        broken["rows"][2] = [4999, 5001]  # Unsupported row must stay fixed.
        night.save(self.folder / "frozen-1.json", {"epochs": 10, "packet": broken})
        with self.assertRaises(ValueError):
            self.checkpoint()
        self.exercises.assert_not_called()
        self.assertFalse((self.folder / "stage-1.json").exists())

    def test_ineligible_before_probe_or_on_one_severe_regression(self):
        self.state["epochs"] = 7
        self.assertFalse(self.checkpoint()["eligible"])
        self.state.update(epochs=24, best=self.base)
        self.assertFalse(self.checkpoint(2)["eligible"])
        self.exercises.assert_not_called()
        self.state.update(epochs=32, best=self.good)
        self.exercises.return_value = ([[95, 5], [50, 50], [0, 0]], "other", 24)
        result = self.checkpoint(3)
        self.assertGreater(result["scores"]["average_gain"], 0)
        self.assertLess(result["scores"]["delta"]["b"], -.002)
        self.assertFalse(result["eligible"])

    def test_duplicate_batch_does_not_advance_state(self):
        self.state["seen"].append("fixture")
        before = deepcopy(self.state)
        with self.assertRaisesRegex(ValueError, "Duplicate batch"):
            night.tick(self.folder, [], self.state, self.base, self.calibration)
        self.assertEqual(self.state, before)
        self.assertFalse((self.folder / "history.jsonl").exists())

    def test_reject_resume_with_new_identity_or_damaged_model(self):
        path = self.folder / "state.json"
        night.save(path, self.state)
        with self.assertRaises(ValueError):
            night.start(self.folder, self.base, self.calibration, "changed")
        self.state["best"]["rows"][0] = [9500, 500]
        night.save(path, self.state)
        with self.assertRaises(ValueError):
            night.start(self.folder, self.base, self.calibration, "synthetic")
        self.exercises.assert_not_called()


if __name__ == "__main__":
    unittest.main()
