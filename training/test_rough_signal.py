"""Synthetic inputs only. Run python -B -m training.test_rough_signal."""

import json
import unittest

import numpy as np

from training.rough_signal import BOOTS, SHUFFLES, SPLITS, counts, report


LOW = (4., 4.)
HIGH = (9., 8.)


class SignalTest(unittest.TestCase):
    def test_threshold_requires_both_axes_on_one_row(self):
        rows = [[(1, 7), (7, 1)], [(1, 4), (4, 1), (4, 5), (10, 10)]]
        np.testing.assert_array_equal(counts(rows), [[2, 1, 1, 0], [4, 3, 2, 2]])
        for bad in [[(1., np.nan)], [(np.inf, 1.)], [(0, 2)], [(4, 11)], [(3,)], []]:
            with self.assertRaises(ValueError):
                counts([bad])

    def test_always_grouped(self):
        for groups, folds in [([0, 0], [0, 1]), ([0], [1, 2]), ([0, 1], [np.nan, 1])]:
            with self.assertRaises(ValueError):
                report([[LOW, HIGH]]*2, groups, folds)

    def test_screens_weighted_equally_and_pair_without_replacement(self):
        rows = [[LOW, HIGH], [LOW, LOW, HIGH], [HIGH, HIGH, HIGH], [LOW]]
        out = report(rows, [0, 0, 1, 2], [0, 0, 0, 1])
        self.assertEqual(out["all"]["jointLow"], 4)
        self.assertEqual(out["all"]["rows"], 9)
        self.assertIsNone(out["folds"][1]["paired"])
        pairs = out["paired"]
        self.assertEqual(pairs["screens"], 3)
        self.assertEqual(pairs["groups"], 2)
        self.assertAlmostEqual(pairs["bothLow"], 1/9)
        self.assertAlmostEqual(pairs["firstLow"], (1/2+2/3)/3)
        self.assertAlmostEqual(pairs["repeatGivenLow"], 2/7)
        self.assertAlmostEqual(pairs["agreement"], 4/9)
        # Distinct panel sizes are never pooled. One size-two screen is fixed.
        self.assertAlmostEqual(pairs["independentAgreement"], (1/2 + 2*5/9)/3)
        self.assertAlmostEqual(out["permutation"]["expectedBothLow"], 2/45)
        self.assertFalse(out["advanceToDevelopmentFit"])
        json.dumps(out, allow_nan=False)

    def test_permutation_matches_exact_two_of_four(self):
        out = report([[LOW]*2, [HIGH]*2], [1, 2], [0, 0])
        self.assertAlmostEqual(out["permutation"]["expectedBothLow"], 1/6)
        self.assertAlmostEqual(out["permutation"]["p"], 1/3, delta=.035)
        self.assertEqual(out["paired"]["stratifiedKappa"], 1)
        self.assertFalse(out["advanceToDevelopmentFit"])

    def test_high_marginal_agreement_is_not_evidence(self):
        # Independent reassignment within folds cannot change these observations.
        homogeneous = [[LOW]*3]*10 + [[HIGH]*3]*10
        out = report(homogeneous, np.arange(20), [0]*10 + [1]*10)
        self.assertEqual(out["paired"]["agreement"], 1)
        self.assertIsNone(out["paired"]["stratifiedKappa"])
        self.assertEqual(out["permutation"]["p"], 1)
        self.assertFalse(out["advanceToDevelopmentFit"])
        for rows in [[[LOW]], [[HIGH, HIGH]], [[LOW, LOW]]]:
            degenerate = report(rows, [0], [0])
            self.assertFalse(degenerate["advanceToDevelopmentFit"])
            json.dumps(degenerate, allow_nan=False)

    def test_isolated_positives_fail(self):
        out = report([[LOW, HIGH, HIGH]]*60, np.arange(60), np.arange(60)%5)
        self.assertLess(out["paired"]["stratifiedKappa"], 0)
        self.assertEqual(out["paired"]["repeatGivenLow"], 0)
        self.assertEqual(out["permutation"]["p"], 1)
        self.assertFalse(out["advanceToDevelopmentFit"])

    def test_repeatable_positive_control(self):
        rows = ([[LOW]*3, [HIGH]*3]*12)*5
        groups, folds = np.arange(120), np.arange(120)//24
        out = report(rows, groups, folds)
        self.assertEqual(out, report(rows, groups, folds))
        self.assertTrue(out["advanceToDevelopmentFit"])
        self.assertAlmostEqual(out["clusterKappa95"]["lo"], 1)
        self.assertEqual(out["clusterKappa95"]["valid"], BOOTS)
        self.assertEqual(out["permutation"]["bothLow"]["valid"], SHUFFLES)
        self.assertEqual(out["randomHalves"]["pearson"]["valid"], SPLITS)
        self.assertAlmostEqual(out["randomHalves"]["pearson"]["lo"], 1)
        self.assertEqual(out["randomHalves"]["meanAbsoluteDifference"]["hi"], 0)
        self.assertEqual(out["randomHalves"]["crossHalfAgreement"]["lo"], 1)
        json.dumps(out, allow_nan=False)


if __name__ == "__main__":
    unittest.main()
