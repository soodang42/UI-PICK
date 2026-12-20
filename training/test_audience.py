"""Tests for an offline multi-viewer study. No actual ratings."""

import unittest
import itertools

if __name__ == "__main__":
    from training import audience_study as study
    from training.audience_study import data, model, np, torch


@unittest.skipUnless(__name__ == "__main__", "Requires optional training environment")
class GroupTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        rng = np.random.default_rng(99)
        cls.ds = data.divide(
            rng.normal(size=(300, 16)),
            rng.normal(size=(300, 60)),
            np.arange(300) // 2,
            np.arange(300) % 3,
        )
        torch.set_num_threads(1)

    def test_independent_splits(self):
        ds = self.ds
        visits = np.zeros_like(ds.scores)
        for u, g in itertools.product(range(data.PEOPLE), range(data.GROUPS)):
            train, test, part, valid = data.roles(ds, u, g)
            visits += test
            self.assertFalse(((part | valid) & ~train).any())
            self.assertFalse((train.any(0) & test.any(0)).any())
            self.assertFalse(set(ds.groups[train.any(1)]) & set(ds.groups[test.any(1)]))
        np.testing.assert_array_equal(visits, 1)

    def test_score_blind(self):
        ds = self.ds
        learn, test, _, _ = data.roles(ds, 0, 0)
        before = data.trials(ds, test, 0, 0, 9)
        x = model.statistics(ds, learn, np.zeros(len(ds.x)), ds.x, False)
        ds.scores[test] *= -1
        try:
            after = data.trials(ds, test, 0, 0, 9)
            x2 = model.statistics(ds, learn, np.zeros(len(ds.x)), ds.x, False)
            for a, b in zip(x[:3], x2[:3], strict=True):
                torch.testing.assert_close(a, b)
            for (u, s, ids), (u2, s2, ids2) in zip(before, after, strict=True):
                self.assertEqual((u, s), (u2, s2))
                np.testing.assert_array_equal(ids, ids2)
                self.assertTrue(test[ids, u].all())
                self.assertTrue((ds.sources[ids] == s).all())
                self.assertTrue(all(len(set(ds.groups[r])) == 9 for r in ids))
        finally:
            ds.scores[test] *= -1

    def test_closed_forms(self):
        self.assertAlmostEqual(model.pair(np.zeros(2), np.eye(2)), 1.0 / np.sqrt(np.pi))
        self.assertAlmostEqual(model.triple(np.zeros(3), np.eye(3)), 1.5 / np.sqrt(np.pi))

    def test_correlated(self):
        # Compare against a separately sampled multivariate Gaussian maximum.
        mu = np.array([-0.4, 0.05, 0.08])
        cov = np.array([[1.1, -0.4, 0.2], [-0.4, 1.6, 0.7], [0.2, 0.7, 0.98]])
        z = np.random.default_rng(599).multivariate_normal(mu, cov, size=200000)
        self.assertAlmostEqual(model.triple(mu, cov), float(z.max(1).mean()), delta=0.008)
        for order in itertools.permutations(range(3)):
            self.assertAlmostEqual(
                model.triple(mu[list(order)], cov[np.ix_(order, order)]), model.triple(mu, cov)
            )

    def test_shared_random_slope(self):
        rows = np.arange(9)[None]
        slopes = np.array([1, 1, -1, 0.1, 0.1, 0.1, 0.1, 0.1, 0.1])[:, None]
        pack = (
            np.array([3.0, 2.9, 2.8, 2.0, 2.0, 2.0, 2.0, 2.0, 2.0]),
            slopes,
            {"personal": (slopes, 0.2)},
        )
        self.assertEqual(model.select(pack, rows, 2, "personal").tolist(), [[0, 2]])
        self.assertEqual(model.select(pack, rows, 2, "uncorrelated").tolist(), [[0, 1]])
        pack[-1]["personal"] = (0 * slopes, 0.2)
        self.assertEqual(model.select(pack, rows, 3, "personal").tolist(), [[0, 1, 2]])

    def test_fit(self):
        ds = self.ds
        train, _, _, _ = data.roles(ds, 1, 2)
        stats = model.statistics(ds, train, np.zeros(len(ds.x)), ds.x, False)
        loss, w, var = model.estimate(stats, 8123)
        self.assertTrue(np.isfinite(loss))
        self.assertEqual(w.shape, (16, 3))
        self.assertGreater(var, 0)

    def test_group_weights(self):
        info = np.array([[0, 0, 0, 1], [0, 0, 0, 2], [0, 1, 3, 4], [1, 0, 5, 6]])
        raw = np.array([0.4, 0.5, 0.2, 0.6])[:, None, None]
        pair = study.aggregate(info, raw)
        np.testing.assert_allclose(pair[:, 0, 0], [0.325, 0.6])
        exact = []
        for i in range(7):
            keep = (info[:, 2:] != i).all(1)
            exact.append(study.aggregate(info[keep], raw[keep]).mean())
        lo, hi = study.sensitivity(info, raw[:, :, 0])
        self.assertAlmostEqual(min(exact), lo[0])
        self.assertAlmostEqual(max(exact), hi[0])


if __name__ == "__main__":
    unittest.main()
