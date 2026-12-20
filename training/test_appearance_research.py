"""Sanity checks with synthetic numbers only. No network or archived screen reads."""

import unittest
from unittest.mock import patch

try:
    from training import gaze_fit, critique_patches, discern_fit, appearance_mobile
    from training.visual_encoder import np
except ModuleNotFoundError as exc:
    if exc.name not in ("onnxruntime", "PIL", "numpy", "scipy", "sklearn", "torch", "tokenizers"):
        raise
    raise unittest.SkipTest("Optional appearance research dependencies")


class SpatialArithmetic(unittest.TestCase):
    def test_ties_have_fractional_credit(self):
        uniform = np.ones((2, 10)) * 0.1
        truth = np.eye(10)[:2]
        result = gaze_fit.score(uniform, truth)
        np.testing.assert_allclose(result["top20"], [0.2, 0.2])
        np.testing.assert_allclose(result["bits"], np.log2(10))

    def test_maps_have_unit_mass_even_for_fine_print(self):
        grid = critique_patches.masks([[0, 0, 1, 1], [0.4, 0.13, 0.401, 0.2], [0.9, 0.95, 1, 1]])
        np.testing.assert_allclose(grid.sum(axis=(1, 2)), [1.0, 1.0, 1.0])
        self.assertLess(grid[1].astype(bool).sum(), 8)
        self.assertGreater(grid[2, -1, -1], 0)
        self.assertEqual(grid[2, 0, 0], 0)

    def test_family_groups_use_transitive_closure(self):
        a = np.zeros((4, 2, 2, 3))
        a[1] = 0.03
        a[2] = 0.06
        a[3] = 0.5
        self.assertEqual(len(set(gaze_fit.groups(a))), 2)

    def test_no_held_values_in_estimated_spatial_baseline(self):
        rng = np.random.default_rng(85)
        x = rng.normal(size=(6, 10, 4)).astype("f")
        y = rng.uniform(size=(6, 10)).astype("f")
        y /= y.sum(axis=1, keepdims=True)
        tr = np.arange(4)
        first = gaze_fit.estimate(x, y, tr)
        y[4:] = np.nan
        x[4:] = np.nan
        second = gaze_fit.estimate(x, y, tr)
        for a, b in zip(first, second):
            np.testing.assert_allclose(a, b)


class PreferenceArithmetic(unittest.TestCase):
    def test_repeated_pair_receives_one_vote_weight(self):
        samples = [
            ("a", "b", "Rico", "Rico", "same", [1, 0]),
            ("b", "a", "Rico", "Rico", "same", [0, 0]),
            ("c", "b", "Rico", "Rico", "x", [0, 0]),
            ("d", "e", "Rico", "Rico", "z", [0, 1]),
        ]
        frames = {k: i for i, k in enumerate("abcde")}
        with patch.object(discern_fit.ds, "annotated", return_value=samples):
            pair = discern_fit.pairset(
                frames, np.array(["Rico"] * 5), np.arange(5), np.array([0, 0, 0, 1, 1]), "train"
            )
        self.assertEqual(pair["counts"]["pairs"], 2)
        self.assertEqual(pair["counts"]["tied"], 1)
        self.assertEqual(pair["counts"]["components"], 1)
        self.assertEqual(pair["w"].sum(), 2.0)
        pred = discern_fit.apply(pair, np.arange(5))
        np.testing.assert_allclose(pred + discern_fit.apply(pair, -np.arange(5)), 1.0)

    def test_same_app_and_ties(self):
        actual = np.array([1, 1, 2, 4, 5, 6])
        predicted = np.array([3, 3, 4, 2, 2, 2])
        result = appearance_mobile.within_app(actual, predicted, np.array([1, 1, 1, 2, 2, 3]))
        self.assertEqual(result, dict(apps=2, pairs=3, ordered=0.75))


if __name__ == "__main__":
    unittest.main()
