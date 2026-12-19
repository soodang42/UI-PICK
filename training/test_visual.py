"""Small fixtures test the pipeline without network access or fitting on private data."""
import json
from pathlib import Path
import tempfile
import unittest

from training.fit_visual import passed, quality, screens
from training.visual_data import HASHES, ROOT, ratings, verified_csv
from training.visual_features import boxes, features
import numpy as np


class VisualTests(unittest.TestCase):
    def test_only_reviewed_inputs(self):
        self.assertEqual(set(HASHES), {"train", "valid", "test", "uicrit"})
        with tempfile.TemporaryDirectory() as directory:
            cache = Path(directory)
            (cache/"screenai").mkdir()
            (cache/"screenai/train.csv").write_bytes(b"unreviewed")
            with self.assertRaisesRegex(ValueError, "SHA-256"):
                verified_csv("train", cache=cache)
            with self.assertRaises(KeyError):
                verified_csv("other", cache=cache)
            with self.assertRaises(FileNotFoundError):
                verified_csv("test", cache=cache)

    def test_layout_ignores_text_and_duplicate_boxes(self):
        a = ("LIST_ITEM 0 999 0 400 (TEXT First, 10 20 30 40 caption 20 300 20 70, "
             "BUTTON 10 200 100 220 (LABEL name 40 180 120 180)), "
             "BUTTON 10 200 100 220, UNKNOWN 1 90 1 90")
        b = a.replace("First, 10 20 30 40 caption", "other").replace("name", "label")
        self.assertEqual(boxes(a), boxes(b))
        self.assertEqual(len(boxes(a)), 4)
        f = features(boxes(a))
        self.assertAlmostEqual(f["control_share"], 1/3)
        self.assertAlmostEqual(f["text_share"], 2/3)
        self.assertEqual(f["middle"], 0)
        self.assertTrue(0 < f["top"] < 1)
        self.assertIsNone(features(boxes("BUTTON 9 8 1 40")))

    def test_dedup_across_splits_and_per_screen_mean(self):
        labels, count = ratings([dict(rico_id="a", aesthetics_rating=n) for n in (3, 9)])
        self.assertEqual((labels, count), ({"a": 6}, 2))
        with self.assertRaises(ValueError):
            ratings([dict(rico_id="a", aesthetics_rating=11)])
        layout = "TEXT title 2 200 9 37, IMAGE 2 200 60 180, BUTTON 2 160 200 270"

        def row(key, value):
            return dict(screen_id=key, screen_annotation=value)

        ids, layouts = set(), set()
        names, x, y, _ = screens([row("a", layout)], labels, ids, layouts)
        self.assertEqual(len(names), x.shape[1])
        self.assertEqual(y.tolist(), [6])
        changed = layout.replace("270", "280")
        rows = [row("a", changed), row("b", layout), row("c", changed), row("d", "")]
        fields, _, y, counts = screens(rows, labels, ids, layouts)
        self.assertEqual(fields, names)
        self.assertEqual(len(y), 1)
        self.assertTrue(np.isnan(y[0]))
        self.assertEqual(counts["duplicate_id"], 1)
        self.assertEqual(counts["duplicate_layout"], 1)
        self.assertEqual(counts["too_sparse"], 1)

    def test_evaluation_and_rating_gate(self):
        y = np.array([1., 2., 2.])
        baseline = quality(y, np.ones(3))
        self.assertEqual(baseline["pair_accuracy"], .5)
        self.assertTrue(passed(dict(prototype=quality(y, y), mean_rating=baseline)))
        self.assertFalse(passed(dict(prototype=baseline, mean_rating=baseline)))
        self.assertFalse(passed(dict(prototype=dict(mae=.1, pair_accuracy=.4), mean_rating=baseline)))

    def test_export_matches_report_and_ridge_predictions(self):
        model = json.loads((ROOT/"server/visual.json").read_text(encoding="utf8"))
        report = json.loads((ROOT/"training/visual_metrics.json").read_text(encoding="utf8"))
        self.assertEqual(HASHES, report["sha256"])
        self.assertEqual(model["samples"], report["train"]["screens"])
        self.assertEqual(model["rated"], report["train"]["rated"])
        self.assertEqual(model["rank_by_rating"], passed(report["valid"]))
        reg = model["regression"]
        for center in model["centers"]:
            score = reg["mean"] + sum(w*(center["layout"][k]-reg["origin"][k])
                                      for k, w in reg["weights"].items())
            self.assertAlmostEqual(score, center["rating"], delta=1e-5)
