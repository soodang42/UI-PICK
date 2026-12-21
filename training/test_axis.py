"""Synthetic CPU checks. Does not read app records or fitted weights."""

import unittest
from types import SimpleNamespace

from training import axis_vote as inference

if __name__ == "__main__":
    from training import axis_train as fit, axis_review as review
    from training.axis_train import np


def sketch(x):
    return SimpleNamespace(focus=(x, 35, 180, 200), typeBox=(24, 42, 32), art="test")


def little_tree():
    return [[0, 0.25, 1, 2], [[[1, 1], [3, 1], [2, 2], [0, 1]]], [[[0, 1], [1, 0], [1, 1], [1, 0]]]]


class Portable(unittest.TestCase):
    def test_traversal(self):
        self.assertEqual(inference.vote(sketch(90), [little_tree()], 2)[1], [0.75, 0.25])
        self.assertEqual(inference.vote(sketch(91), [little_tree()], 2)[1], [1.0, 0.0])

    def test_tamper(self):
        with self.assertRaises(ValueError):
            inference.vote(sketch(2), [[[0, 0.5, 0, 0]]], 2)
        z = little_tree()
        z[1][0][0] = [0, 0]
        with self.assertRaises(ValueError):
            inference.vote(sketch(12), [z], 2)

    def test_separate_axes(self):
        a = little_tree()
        b = little_tree()
        b[0][2], b[0][3] = b[0][3], b[0][2]
        model = dict(
            bins=2,
            experts=[
                dict(kind="local", model=[a], weights=[0.7, 0, 1, 0.5]),
                dict(kind="shallow", model=[b], weights=[0.3, 1, 0, 0.5]),
            ],
        )
        rows = inference.probabilities(sketch(45), model)
        self.assertEqual(rows[1], [1, 0])
        self.assertAlmostEqual(rows[0][0], 0.35)
        self.assertEqual(rows[-1], [0.5, 0.5])
        for z in rows:
            self.assertAlmostEqual(sum(z), 1.0)


@unittest.skipUnless(__name__ == "__main__", "Optional model training environment")
class Calibration(unittest.TestCase):
    def test_learn_reliable_each_dimension(self):
        y = np.zeros((12, 4, 2))
        y[:, :, 0] = 1
        pred = np.zeros((2, 3, 12, 4, 2))
        pred[0, :, :, :2, 0] = 1
        pred[0, :, :, 2:, 1] = 1
        pred[1] = 1 - pred[0]
        coef, loss = fit.learn_weights(pred, y, np.repeat(np.arange(6), 2))
        self.assertTrue((coef >= 0).all())
        np.testing.assert_allclose(coef.sum(0), 1)
        self.assertTrue((loss[:, -1] < 0.00001).all())
        self.assertTrue(np.all(coef[1, 2:] > 0.99))

    def test_reject_app_dominance(self):
        X = np.ones((31, 21))
        y = np.ones((31, 4, 32)) / 32
        tree = fit.DecisionTreeRegressor().fit(X, y[:, 0])
        with self.assertRaises(ValueError):
            fit.pack(tree, np.ones(31), X, y, np.ones(31))

    def test_exact_vectors_and_mobile_decode(self):
        rng = np.random.default_rng(514)
        x = rng.integers(0, 128, (100, 7))
        y = rng.random((100, 4))
        ds = fit.a.Batch(np.arange(100), x, y)
        bank = fit.forest("local", ds, 997)
        test = fit.estimate(bank, ds.x[:4])
        for z, p in zip(ds.x[:4], test, strict=True):
            s = SimpleNamespace(focus=z[:4], typeBox=z[4:])
            np.testing.assert_allclose(inference.vote(s, bank, 32), p, rtol=1e-12, atol=1e-12)

    def test_original_art_preserved(self):
        q = (25, 30, 180, 245, 10, 30, 130, 10, 356, 110)
        with self.assertRaises(ValueError):
            review.validate([sketch(25)], [q], [(100, *q[1:])])


if __name__ == "__main__":
    unittest.main()
