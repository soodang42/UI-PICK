"""Offline training environment only. All inputs are geometric fixtures."""

import unittest
from unittest.mock import patch

if __name__ == "__main__":
    from training import subject_review as review
    from training.subject_review import data, fit, np, torch, m, K
    from training.subject_fit import mentor


@unittest.skipUnless(__name__ == "__main__", "Requires optional training environment")
class Study(unittest.TestCase):
    def setUp(self):
        torch.manual_seed(57)
        torch.set_num_threads(2)

    def test_unique(self):
        x = np.random.default_rng(23).integers(0, 255, (5, 32, 32, 3), dtype=np.uint8)
        x[2] = x[0, :, ::-1]
        x[3] = np.minimum(x[1], 250) + 4
        self.assertEqual(
            data.unique(x, np.array(list("abcdb"))).tolist(), [True, True, False, False, False]
        )

    def test_area(self):
        rect = np.array([[0.03, 0.07, 0.916, 0.63], [0.2, 0.3, 0.205, 0.75], [0, 0, 1, 1]])
        areas = (rect[:, 2] - rect[:, 0]) * (rect[:, 3] - rect[:, 1])
        for n in (16, 37, 96):
            actual = data.raster(rect, n)
            self.assertTrue((actual >= 0).all() and (actual <= 1).all())
            np.testing.assert_allclose(actual.mean((1, 2)), areas, atol=1.0e-12)
        for bad in (
            [0.5, 0.5, 0.4, 0.95],
            [1.0, 0, 1.0, 1],
            [0.05, 0.1, 0.6, 1.1],
            [np.nan, 0.0, 1.0, 1.0],
        ):
            with self.assertRaises(ValueError):
                data.raster(np.array([bad]))

    def test_protected_galleries(self):
        with self.assertRaises(ValueError):
            data.folds(np.arange(K), (2, 2))
        with self.assertRaises(ValueError):
            data.folds(np.arange(K), tuple(range(K)))
        a, b = data.folds(np.arange(K), (K,))
        self.assertEqual(len(a), K)
        self.assertEqual(len(b), 0)

    def test_teacher_no_leakage(self):
        g = np.arange(24) % K
        for outer in range(K + 1):

            def simulate(block, groups, stamp):
                if outer != K:
                    self.assertIn(outer, block)
                tr, ids = data.folds(groups, block)
                self.assertFalse(set(g[tr]) & set(g[ids]))
                return ids, np.broadcast_to((ids + 1)[:, None, None], (len(ids), 16, 16)), None

            with patch.object(mentor, "check", simulate):
                pred, _ = mentor.nested(g, outer, None)
                np.testing.assert_array_equal(
                    pred[:, 0, 0], np.where(g != outer, np.arange(len(g)) + 1, 0)
                )

    def test_teacher_locality(self):
        # No held-out example can change another example through batch normalization.
        net = mentor.Guide().eval()
        x = torch.randn(4, 384, 16, 16)
        with torch.inference_mode():
            solo = net(x[:1])
            mixed = net(x)[:1]
        torch.testing.assert_close(solo, mixed, atol=1e-5, rtol=1e-4)

    def test_direction(self):
        operator = torch.tensor(data.operator().reshape(-1, 256).T, dtype=torch.float32)
        target = torch.zeros(2, 256)
        target[0, 35] = 1
        target[1, 220] = 1
        self.assertLess(
            float(m.geometry(target, target, operator)),
            float(m.geometry(target.flip(0), target, operator)),
        )

    def test_student(self):
        operator = torch.tensor(data.operator().reshape(-1, 256).T, dtype=torch.float32)
        x = torch.rand(5, 3, 32, 32)
        y = torch.rand(5, 16, 16)
        h = torch.randn(5, 384, 16, 16)
        alt = torch.rand_like(y)
        for kind in m.METHODS:
            mask = m.distill(y, alt, kind)
            if kind in ("boxes", "utility"):
                torch.testing.assert_close(y, mask)
            rng = torch.Generator().manual_seed(17)
            z, t, hidden = m.augment(x, mask, h if kind == "latent" else None, rng)
            net = m.model(kind)
            value = m.loss(kind, net, z, t, hidden, operator)
            value.backward()
            for p in net.parameters():
                self.assertTrue(p.grad is not None and torch.isfinite(p.grad).all())
            with torch.inference_mode():
                estimates = m.fm.score(net, m.fm.features(x))
                torch.testing.assert_close(estimates.sum((1, 2)), torch.ones(5))

    def test_stress(self):
        batch = dict(
            x=np.zeros((K, 32, 32, 3)), group=np.arange(K), rect=np.array([[0.12, 0.22, 0.5, 0.65]] * K)
        )
        matrix = data.matrix(batch)
        field = data.raster(batch["rect"]).reshape(K, -1)
        score = review.best(batch, matrix, field / field.sum(1, keepdims=True))
        self.assertGreater(score["gain"], 0.001)
        self.assertEqual(score["damaged"], 0)

    def test_gate_preserves_first_thresholds(self):
        stage = dict(
            choice=dict(folds=[0.01] * K, objective=0.1), controls={"old": {"objective": 0.025}}
        )
        s = dict(
            gain=0.03,
            damaged=0.01,
            worst=-0.04,
            sheets={"0": 0.02, "1": 0.03, "2": 0.04},
            better=0.06,
            worse=0.02,
        )
        c = dict(fit=s, legacy={"gain": 0.02}, color={"gain": 0.01})
        stats = dict(stress=c, actual=c)
        review_data = dict(metrics=stats, individual=[stats, stats])
        self.assertTrue(all(review.decision(stage, review_data, c, True).values()))
        s["gain"] = 0.004
        self.assertFalse(all(review.decision(stage, review_data, c).values()))
        s["gain"] = 0.03
        stage["choice"]["folds"][1] = -0.002
        self.assertFalse(all(review.decision(stage, review_data, c).values()))


if __name__ == "__main__":
    unittest.main()
