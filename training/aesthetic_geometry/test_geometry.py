"""Synthetic checks only. No cached ratings or images required."""
import json
import unittest
from unittest.mock import patch
import numpy as np
from . import features, models, evaluation


class GeometryTest(unittest.TestCase):
    def test_features(self):
        flat = features.visual(np.zeros(68))
        self.assertEqual(len(flat), 57)
        self.assertAlmostEqual(flat["edge.center"], 1/9)
        self.assertAlmostEqual(flat["edge.biasY"], 0.)
        items = (("text", 25, 235, 50, 100), ("text", 25, 220, 135, 185))
        measured = features.composition(items)
        self.assertEqual(len(measured), 64)
        self.assertAlmostEqual(measured["text.gap.typical"], 35 * .74)
        self.assertTrue(np.isfinite(list(features.composition([]).values())).all())

    def test_groups(self):
        features.verify_groups([1, 2, 2, 3], [0, 1, 1, -1])
        with self.assertRaisesRegex(ValueError, "Leakage"):
            features.verify_groups([1, 2, 2], [0, 1, -1])

    def test_metrics(self):
        y = np.array([2., 2., 4., 3., 1.])
        apps = np.array([0, 0, 0, 1, 1])
        report = evaluation.metrics(y, {"candidate": y, "previous": -y, "mean": np.ones(5)}, apps)
        self.assertEqual(report["pairs"], 9)
        self.assertEqual(report["sameAppPairs"], 3)
        self.assertEqual(report["sameAppCount"], 2)
        self.assertEqual(report["mean"]["ordered"], .5)
        self.assertEqual(report["previous"]["sameAppOrdered"], 0.)
        self.assertTrue(evaluation.passes(report))
        ci = evaluation.intervals(y, {"candidate": y, "previous": -y, "mean": np.ones(5)}, apps)
        self.assertTrue(all(a > 0 for a, _ in ci.values()))
        self.assertEqual(ci["orderedVsHalf"], [.5, .5])

    def test_legacy_parity(self):
        rng = np.random.default_rng(100)
        x, y = rng.normal(size=(40, 15)), rng.normal(size=40)
        tr, val = x[:26], x[26:]
        old = features.prior.fit(tr, y[:26], 5000)
        new = models.fit("base/mobile/5000", tr, y[:26])
        np.testing.assert_array_equal(features.prior.infer(old, val), models.predict(new, val))
        # The previous normalized linear kernel in dual form.
        z = np.clip((x - tr.mean(0))/tr.std(0), -3, 3)
        z -= z[:26].mean(0)
        z /= np.linalg.norm(z, axis=1, keepdims=True)
        gram = z @ z.T
        for alpha in (.2, 1, 4, 16):
            p = models.fit(f"base/kernel/{alpha}", tr, y[:26])
            dual = np.linalg.solve(gram[:26, :26] + alpha * np.eye(26), y[:26]-y[:26].mean())
            expected = gram[26:, :26] @ dual + y[:26].mean()
            np.testing.assert_allclose(models.predict(p, val), expected, atol=1e-10)

    def test_round_trip(self):
        rng = np.random.default_rng(999)
        x, y = rng.normal(size=(100, 7)), rng.normal(size=100)
        for key in models.grid("visual")["candidate"]:
            model = models.fit(key, x, y)
            restored = json.loads(json.dumps(model, allow_nan=False))
            np.testing.assert_array_equal(models.predict(model, x), models.predict(restored, x))

    def test_validation_targets_cannot_affect_own_forecast(self):
        rng = np.random.default_rng(200)
        folds = np.arange(70) % 5
        x, y = rng.normal(size=(70, 6)), rng.normal(size=70)
        grid = {"previous": ["base/kernel/1", "base/kernel/16"],
                "candidate": ["full/ridge/1", "derived/ridge/16"]}
        data = {"base": x[:, :3], "full": x, "derived": x[:, 3:]}
        with patch.object(models, "grid", return_value=grid):
            reference, _ = models.development("visual", data, y, folds)
            for part in range(5):
                val = folds == part
                perturbed = y.copy()
                perturbed[val] += 100
                second, _ = models.development("visual", data, perturbed, folds)
                for key in reference:
                    np.testing.assert_array_equal(reference[key][val], second[key][val])


if __name__ == "__main__":
    unittest.main()
