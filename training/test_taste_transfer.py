"""Synthetic checks for the grouped taste experiment. Never loads a public corpus."""

import unittest
from types import SimpleNamespace as NS
from unittest.mock import patch
from training import taste_review as review
from training.taste_review import data, fit, core, torch, np


class Tests(unittest.TestCase):
    def test_masked_groups(self):
        groups = np.r_[np.arange(955) // 2, np.arange(238) + 9000]
        seen = []
        for k in range(data.K):
            a, b = data.split(groups, k)
            self.assertFalse(set(groups[a]) & set(groups[b]))
            self.assertLess(max(a), data.N)
            seen.extend(b.tolist())
        self.assertEqual(sorted(seen), list(range(data.N)))
        self.assertRaises(ValueError, data.split, groups, 9)

    def test_no_validation_targets_used(self):
        rng = np.random.default_rng(781)
        g = np.arange(1193)
        f = NS(
            hand=rng.normal(size=(1193, 7)),
            tiles=rng.normal(size=(1193, 2, 3, 4)),
            target=rng.normal(size=1193),
            deep=rng.normal(size=(1193, 3, 4)),
            scores=rng.integers(1, 8, size=(1193, 2)),
            source=g % 3,
            groups=g,
        )
        first = fit.prepare(f, 1, "cpu")
        for v in (f.hand, f.tiles, f.target, f.deep, f.scores):
            v[first.valid] = 999
        second = fit.prepare(f, 1, "cpu")
        for k in ("target", "hist", "reference", "wins"):
            self.assertTrue(torch.equal(getattr(first, k), getattr(second, k)))
        self.assertTrue(torch.equal(first.hand[: len(first.train)], second.hand[: len(first.train)]))

    def test_origin_and_ties(self):
        person = np.array([[1, 5], [2, 5], [1, 4], [2, np.nan]], dtype=float)
        w = data.pairs(person, np.array([1, 2, 1, 3]), np.array([0, 0, 0, 1]))
        np.testing.assert_array_equal(w, [[0, 0, 0, 0], [1, 0, 2, 0], [0, 0, 0, 0], [0, 0, 0, 0]])
        p = data.dist(person)
        np.testing.assert_array_equal(p[-1], np.eye(7)[1])

    def test_input_precision(self):
        raw = np.full((2, 100, 160, 3), 255, dtype=np.uint8)
        raw[1, :, ::2] = 0
        x = data.tiles(raw)
        self.assertEqual(x.shape, (2, 10, 16, 16))
        np.testing.assert_allclose(x[0, :, :, :3], 1)
        np.testing.assert_allclose(x[0, :, :, 5:9], 0)
        np.testing.assert_allclose(x[1, :, :, 5], 0.5, atol=1.0e-6)
        self.assertTrue((x[1, :, :, 6] > 0.85).all())
        self.assertRaises(ValueError, data.tiles, raw[:, :-1, :, :])

    def test_score_predictions_are_per_image(self):
        g = torch.randn(7, 175)
        x = torch.randn(7, 10, 16, 16)
        for mode in core.MODES:
            m = core.Critic(mode).eval()
            y = m(g, x)[0][0]
            self.assertAlmostEqual(float(y.detach()), float(m(g[:1], x[:1])[0][0].detach()), places=5)

    def test_empty_preference_and_cold_starts(self):
        y = torch.zeros(6)
        sim = torch.eye(6)
        vote = torch.zeros((6, 6))
        dist = torch.full((6, 7), 1.0 / 7)
        for mode in core.MODES:
            m = core.Critic(mode)
            z = m(torch.zeros(6, 175), torch.zeros(6, 10, 16, 16))
            result = core.loss(z, y, dist, sim, vote, mode)
            result.backward()
            self.assertTrue(torch.isfinite(result))
            self.assertTrue(
                all(torch.isfinite(p.grad).all() for p in m.parameters() if p.grad is not None)
            )

    def test_sham_cannot_win(self):
        rng = np.random.default_rng(73)
        x = rng.normal(size=64)
        f = NS(target=x, groups=np.arange(len(x)), source=np.ones_like(x))
        estimates = {
            mode: np.stack([x if mode in ("sham", "transfer") else -x for _ in core.TIMES])
            for mode in core.MODES
        }
        with patch.object(data, "N", len(x)):
            r = review.decide(f, estimates, x + 0.3 * rng.normal(size=len(x)))
            self.assertIsNone(r["selection"])

    def test_expert_transfer_gate(self):
        row = dict(gain=0.01, candidate=dict(accuracy=0.6), baseline=dict(accuracy=0.58))
        self.assertTrue(review.expert_gate(dict(visual=row, overall=row)))
        self.assertFalse(review.expert_gate(dict(visual={**row, "gain": 0}, overall=row)))
        self.assertFalse(
            review.expert_gate(dict(visual=row, overall={**row, "candidate": dict(accuracy=0.5)}))
        )


if __name__ == "__main__":
    torch.set_num_threads(2)
    unittest.main()
