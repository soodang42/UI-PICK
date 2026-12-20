"""Synthetic checks. No research caches, image files or training jobs required."""

import unittest
from unittest.mock import patch

from training import chroma_fit as f, chroma_review as review
from training.chroma_fit import np, src


def palette(angles):
    a = np.radians(angles)
    return np.stack([a * 0 + 0.5, np.cos(a) * 0.12, np.sin(a) * 0.12], axis=1)


class TestAccent(unittest.TestCase):
    def test_angle_wrap(self):
        colors = palette([359, 1, 179, 90])
        angle, delta = f.distance(colors, colors)
        np.testing.assert_allclose(angle[0], [0, 2, 180, 91])
        self.assertAlmostEqual(delta[0, 2], 0.24)

    def test_reserved_partition_refused_before_read(self):
        with patch.object(f.np, "load", side_effect=AssertionError):
            with self.assertRaises(ValueError):
                f.read("final")
            with self.assertRaises(ValueError):
                src.observation(None, {"part": 1}, {})

    def test_overlay_and_pixel_edge(self):
        rect = np.array([[0, 200, 80, 180], [200, 250, 80, 140], [0, 300, 0, 300]])
        roles = np.array([5, 4, 3])
        np.testing.assert_array_equal(src.separate(roles, rect, rect, 0), [False, True, False])
        overlay = rect.copy()
        overlay[1, 0] -= 1
        self.assertIsNone(src.separate(roles, rect, overlay, 0))
        self.assertIsNone(src.separate(roles, overlay, rect, 0))

    def test_prefers_valid_button_and_excludes_rim(self):
        boxes = np.array([[4, 0, 200, 0, 150], [1, 500, 970, 100, 200]])
        values = np.zeros((2, 20))
        values[:, [0, 3, 11, 9, 10, 14]] = [0.85, 0.2, 0.72, 0.4, 0.14, 0.5]
        values[:, 7] = 0.14
        ok = np.ones(2, bool)
        self.assertIsNone(src.accent(boxes, values, ok))
        values[:, 5] = [0.08, 0.2]
        self.assertEqual(src.accent(boxes, values, ok)[1:], (4, False))
        values[0, 2] = 0.09
        self.assertEqual(src.accent(boxes, values, ok)[1:], (4, True))
        values[0, 0] = 0.25
        self.assertEqual(src.accent(boxes, values, ok)[1:], (1, False))

    def test_order_independent_descriptor_and_fallback(self):
        gray = np.full((1, 30, 30, 3), 85, np.uint8)
        red = np.zeros_like(gray)
        red[..., 0] = 180
        x, cue = f.describe(np.vstack([gray, red]))
        isolated, single = f.describe(red)
        for k in f.CHANNELS:
            np.testing.assert_allclose(x[k][1], isolated[k][0])
        result = f.photo(cue, palette([270, 210]))
        np.testing.assert_allclose(result[0], palette([270])[0])
        np.testing.assert_allclose(result[1], single[0])

    def test_disjoint_folds_and_group_weighting(self):
        g = np.repeat(np.arange(18), np.arange(1, 19))
        assignment = f.folds(g)
        self.assertEqual(len(np.unique(assignment)), 5)
        for k in range(f.N_FOLDS):
            self.assertFalse(set(g[assignment == k]) & set(g[assignment != k]))
        np.testing.assert_allclose(np.bincount(g, weights=f.mass(g)), np.ones(18) / 18)
        flipped = f.folds(g[::-1])
        np.testing.assert_array_equal(assignment, flipped[::-1])

    def test_no_leak_and_primary_mask(self):
        train = dict(group=np.array([1, 2]), rgb=np.array([[1], [2]]))
        with self.assertRaises(ValueError):
            review.verify(train, dict(group=np.array([1]), rgb=np.array([[9]])))
        with self.assertRaises(ValueError):
            review.verify(train, dict(group=np.array([3]), rgb=np.array([[2]])))
        rgb, _, _ = f.sample(dict(**train, target=palette([0, 100]), role=np.array([1, 4])), "buttons")
        np.testing.assert_array_equal(rgb, [[2]])

    def test_learns_signal_and_constant_reduces_to_prior(self):
        group = np.arange(14)
        x = (group % 2).astype(float)[:, None]
        y = palette((group % 2) * 110.0)
        model, record = f.tune(x, y, group)
        np.testing.assert_allclose(model.predict(x), y)
        self.assertIn(record["penalty"], f.PENALTIES)
        flat = f.fit(x * 0, y, group, 0.01)
        np.testing.assert_allclose(flat.predict(x), flat.prior(len(group)))

    def test_exhaustive_mismatch_and_random_link(self):
        group = np.array([4, 4, 3, 9])
        w = review.other_weights(group)
        np.testing.assert_allclose(w[0], [0, 0, 0.5, 0.5])
        np.testing.assert_allclose(w[2], [0.25, 0.25, 0, 0.5])
        constant = np.ones((4, 4))
        self.assertIsNone(review.association(constant, group))
        self.assertEqual(review.association(constant, np.arange(4)), 1.0)
        self.assertLess(review.association(1 - np.eye(20), np.arange(20)), 0.01)

    def test_same_model_bootstrap_zero(self):
        x = np.random.default_rng(123).normal(size=(8, 4))
        info = review.stats({"prior": x, "color": x}, np.arange(8))
        self.assertEqual(info["prior"]["colorMinusThis95"]["angle"], [0, 0])


if __name__ == "__main__":
    with f.threadpool_limits(1):
        unittest.main()
