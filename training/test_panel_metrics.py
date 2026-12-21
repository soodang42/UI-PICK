"""Synthetic panels only. Run python -B -m training.test_panel_metrics."""

import json
import unittest

import numpy as np

from training.panel_metrics import compare, report


def _rho(x, y):
    """Small independent midrank oracle on explicitly repeated observations."""
    def rank(v):
        return [np.count_nonzero(v < t) + 0.5 * np.count_nonzero(v == t) for t in v]
    if len(set(x)) == 1 or len(set(y)) == 1:
        return np.nan
    return np.corrcoef(rank(x), rank(y))[0, 1]


class PanelMetrics(unittest.TestCase):
    def test_fold_only_pairs_and_app_macro(self):
        # Three wins in A, one loss in B, one half-correct comparison in C.
        # D has only rating ties. No comparisons across folds.
        y = [1, 2, 3, 2, 5, 2, 3, 4, 4]
        p = [1, 2, 3, 4, 1, 2, 2, 3, 5]
        out = report(y, p, [1, 1, 1, 2, 2, 3, 3, 4, 4], list("AAABBCCDD"))
        self.assertEqual((out["pairs"], out["appPairs"], out["apps"]), (5, 5, 3))
        self.assertEqual(out["pairAccuracy"], 3.5 / 5)
        self.assertEqual(out["appPairAccuracy"], 0.5)
        self.assertAlmostEqual(out["spearman"], _rho(np.array(y), np.array(p)))
        self.assertAlmostEqual(out["rmse"], np.sqrt(23 / 9))
        json.dumps(out, allow_nan=False)

    def test_app_pair_stricter_than_fold_pair(self):
        out = report([1, 2, 3, 4], [1, 3, 2, 4], ["x", "x", "x", "y"], [1, 2, 2, 2])
        self.assertEqual(out["pairs"], 3)
        self.assertEqual(out["pairAccuracy"], 2/3)
        self.assertEqual((out["appPairs"], out["apps"], out["appPairAccuracy"]), (1, 1, 0))

    def test_undefined_and_tied_metrics(self):
        out = report([2, 2], [1, 2], [1, 1], [2, 2])
        self.assertIsNone(out["pairAccuracy"])
        self.assertIsNone(out["appPairAccuracy"])
        self.assertIsNone(out["spearman"])
        self.assertEqual((out["pairs"], out["apps"]), (0, 0))
        self.assertEqual(report([1, 2], [3, 3], [4, 4], [2, 2])["pairAccuracy"], 0.5)
        result = compare([1], [1], [2], [1], [0], draws=5)
        self.assertEqual(result["spearman"], dict(delta=None, lo=None, hi=None, valid=0))
        self.assertEqual(result["rmse"], dict(delta=1, lo=1, hi=1, valid=5))
        json.dumps(result, allow_nan=False)

    def test_paired_draws_keep_single_group_folds_fixed(self):
        # One group in each stratum means every draw is the original panel.
        result = compare([0, 1, 2], [0, 1, 2], [2, 1, 0], [4, 4, 9], [7, 7, 3], 25)
        self.assertEqual((result["folds"], result["groups"]), (2, 2))
        for key, expected in [("rmse", np.sqrt(8/3)), ("spearman", 2)]:
            self.assertEqual(result[key]["valid"], 25)
            for name in ("lo", "hi", "delta"):
                self.assertAlmostEqual(result[key][name], expected)

    def test_group_draws_match_explicit_repetition(self):
        # Unequal cluster sizes and ties force re-ranking at each draw.
        y = np.array([1, 1, 3, 4, 4, 2, 1, 3])
        p = np.array([3, 2, 3, 2, 3, 2, 1, 3])
        r = np.array([4, 2, 1, 2, 1, 3, 2, 1])
        g = np.array([0, 0, 1, 2, 2, 2, 3, 4])
        f = np.array([0, 0, 0, 1, 1, 1, 1, 1])
        draws = 137
        actual = compare(y, p, r, g, f, draws)
        rng = np.random.default_rng(20261221)
        counts = np.column_stack([rng.multinomial(k, [1/k]*k, draws) for k in (2, 3)])
        diffs = []
        for count in counts:
            a, b, c = [np.repeat(col, count[g]) for col in (y, p, r)]
            rmse = lambda x: np.sqrt(np.mean((a - x)**2))
            diffs.append((rmse(c) - rmse(b), _rho(a, b) - _rho(a, c)))
        for sample, key in zip(np.asarray(diffs).T, ("rmse", "spearman")):
            q = actual[key]
            self.assertEqual(q["valid"], np.isfinite(sample).sum())
            np.testing.assert_allclose([q["lo"], q["hi"]], np.nanpercentile(sample, [2.5, 97.5]),
                                       atol=1e-14)
        self.assertLess(actual["spearman"]["valid"], draws)

    def test_deterministic_pairing_and_signs(self):
        y = np.arange(9)
        p = y % 4
        ref = y // 2
        g = y // 2
        f = g % 2
        a = compare(y, p, ref, g, f, 311)
        self.assertEqual(a, compare(*(x[::-1] for x in (y, p, ref, g, f)), draws=311))
        b = compare(y, ref, p, g, f, 311)
        same = compare(y, p, p, g, f, 311)
        for key in ("rmse", "spearman"):
            self.assertAlmostEqual(a[key]["delta"], -b[key]["delta"])
            self.assertAlmostEqual(a[key]["lo"], -b[key]["hi"])
            self.assertAlmostEqual(a[key]["hi"], -b[key]["lo"])
            self.assertEqual([same[key][k] for k in ("delta", "lo", "hi")], [0, 0, 0])

    def test_reject_malformed_or_leaky_inputs(self):
        x = [1, 2]
        for bad in ([], [1], [[1, 2]], [None, 2], [1, np.inf], [np.nan, 2]):
            with self.assertRaises(ValueError):
                report(x, bad, x, x)
            with self.assertRaises(ValueError):
                compare(x, x, x, bad, x)
        with self.assertRaises(ValueError):
            compare(x, x, x, ["same", "same"], x)
        for bad in (0, -1, 0.5, True):
            with self.assertRaises(ValueError):
                compare(x, x, x, x, x, draws=bad)


if __name__ == "__main__":
    unittest.main()
