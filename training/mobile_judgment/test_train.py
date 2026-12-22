"""Synthetic checks. No screen, review, cache or team ballot is used."""
import unittest

import numpy as np

from training.mobile_judgment.train import app_pairs, cross_fit, forecast, pair_metrics, resample


class JudgmentTest(unittest.TestCase):
    def test_weights_balance_apps(self):
        apps = np.array([0, 1, 2, 1, 2, 2])
        i, j, w = app_pairs(apps)
        np.testing.assert_array_equal(apps[i], apps[j])
        np.testing.assert_allclose(np.bincount(apps[i], weights=w), [0, .5, .5])

    def test_literal_objective(self):
        rng = np.random.default_rng(43)
        x = rng.normal(size=(6, 4))
        y = np.array([6., 6., 3., 5., 9., 7.])
        test = rng.normal(size=(3, 4))
        pred = forecast(x, y, np.array([10, 10, 8, 8, 8, 7]), test)
        z = (x - x.mean(0)) / x.std(0)
        tx = (test - x.mean(0)) / x.std(0)
        design = np.vstack((z / np.sqrt(6), np.sqrt(5) * np.eye(4)))
        target = np.r_[(y - y.mean()) / np.sqrt(6), np.zeros(4)]
        expected = np.linalg.lstsq(design, target, rcond=None)[0]
        np.testing.assert_allclose(pred[:, 1], y.mean() + tx @ expected)
        for i, j, n in [(0, 1, 1), (2, 3, 3), (2, 4, 3), (3, 4, 3)]:
            factor = np.sqrt(.25 / (2 * 2 * n))
            design = np.vstack((design, (z[i] - z[j]) * factor))
            target = np.r_[target, (y[i] - y[j]) * factor]
        expected = np.linalg.lstsq(design, target, rcond=None)[0]
        np.testing.assert_allclose(pred[:, 2], y.mean() + tx @ expected)

    def test_held_labels_and_peers_cannot_change_a_prediction(self):
        rng = np.random.default_rng(42)
        x = rng.normal(size=(80, 5))
        y = rng.normal(size=80)
        apps = np.arange(80) // 2
        groups = apps // 2
        pred, fold = cross_fit(x, y, groups, apps)
        for group in np.unique(groups):
            self.assertEqual(len(np.unique(fold[groups == group])), 1)
        held = fold == fold[0]
        y[held] += 99
        x[held & (np.arange(80) != 0)] += 99
        second, _ = cross_fit(x, y, groups, apps)
        np.testing.assert_allclose(pred[0], second[0])

    def test_constant_screen_without_training_pairs(self):
        x = np.ones((4, 2))
        y = np.array([4, 5, 6, 7])
        np.testing.assert_allclose(forecast(x, y, np.arange(4), x), y.mean())

    def test_app_order_is_macro_and_ties_count_half(self):
        y = np.array([1, 3, 2, 5, 6, 1, 1])
        pred = np.column_stack((np.zeros_like(y), y, [1, 3, 2, 6, 5, 7, 0]))
        groups = np.array([1, 1, 1, 2, 2, 2, 2])
        apps = np.array([1, 1, 1, 2, 2, 3, 3])
        sample, overall, within, bounds = pair_metrics(y, pred, groups, apps, groups)
        self.assertEqual(sample["app_pairs"], 4)
        self.assertEqual(sample["paired_apps"], 2)
        np.testing.assert_allclose(within, [.5, 1, .5])
        np.testing.assert_allclose(bounds[3], [-.5, -.5])

    def test_cluster_resampling_keeps_connected_apps_together(self):
        scores = np.array([[1.], [0.], [.5]])
        bounds = resample(scores, np.array([3, 3, 7]), np.array([0, 0, 0]))
        np.testing.assert_allclose(bounds, [[.5, .5]])
