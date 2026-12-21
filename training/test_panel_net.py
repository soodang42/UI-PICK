"""Synthetic tests only. python -B -m training.test_panel_net"""

import unittest
from types import SimpleNamespace

if __name__ == "__main__":
    from training import panel_fit as f, panel_review as review
    from training.panel_fit import np, torch, net


@unittest.skipUnless(__name__ == "__main__", "Optional training environment")
class Study(unittest.TestCase):
    def setUp(self):
        torch.set_num_threads(1)
        torch.manual_seed(372)
        self.x = torch.randn(5, 24, 8, 5)
        self.y = torch.randn(5, 3)
        self.m = torch.zeros(5, 4, 8, 5)
        self.m[0, 2, 3, 4] = 1.0
        self.m[3, 0, 3, 1] = 1.0
        self.dist = torch.ones(4, 8, 5) / 40
        self.freq = torch.tensor([0.7, 0.2, 0.1, 0.03])

    def model(self, mode="panel"):
        return net.Critic(mode, self.x.shape[1], self.dist, self.freq)

    def test_visual_input_only(self):
        model = self.model().eval()
        with torch.no_grad():
            first = model(self.x[:1])
            batch = model(self.x)
            for a, b in zip(first, batch, strict=True):
                self.assertTrue(torch.allclose(a, b[:1], atol=1e-5))
            self.assertTrue(torch.allclose(first[2].exp().sum(2), torch.ones(1, 4)))

    def test_attention_permutation(self):
        model = self.model().eval()
        indices = torch.tensor([1, 4, 0, 2, 3])
        a, b = model(self.x[indices]), model(self.x)
        for p, q in zip(a, b):
            self.assertTrue(torch.allclose(p, q[indices], atol=1e-5))

    def test_gradient_paths(self):
        for mode in net.MODES:
            model = self.model(mode)
            loss = net.loss(mode, model(self.x), self.y, self.m)
            loss.backward()
            self.assertTrue(torch.isfinite(loss))
            self.assertTrue(torch.isfinite(model.rating[-1].weight.grad).all())
            self.assertEqual(
                model.detail[0].weight.grad is not None, mode in ("free", "misplaced", "panel")
            )
            self.assertEqual(
                model.distribution.weight.grad is not None,
                mode in ("local", "panel", "free", "misplaced"),
            )

    def test_unavailable_annotations(self):
        for mode in net.MODES:
            loss = net.loss(mode, self.model(mode)(self.x), self.y, self.m * 0)
            self.assertTrue(torch.isfinite(loss))
        self.assertEqual(float(net.ranking(self.y[:, 0], torch.ones(5))), 0.0)

    def test_ties_and_pair_direction(self):
        a = torch.tensor([1.0, 2.0, 2.0, 4.0])
        self.assertLess(net.ranking(a, a), net.ranking(-a, a))
        self.assertAlmostEqual(float(net.ranking(a, a)), float(net.ranking(a.flip(0), a.flip(0))))

    def test_extra_labels_leave_primary_control_unchanged(self):
        for mode in ("vision", "edges"):
            preds = self.model(mode)(self.x)
            target = self.y.clone()
            target[:, 1:] += 50
            self.assertEqual(
                net.loss(mode, preds, self.y, self.m), net.loss(mode, preds, target, self.m * 0)
            )

    def test_same_app_leak(self):
        s = SimpleNamespace(
            ids=np.arange(6), groups=np.arange(6), apps=np.arange(6), folds=np.repeat([0, 1], 3)
        )
        tr, va = f.split(s, 1)
        np.testing.assert_array_equal(tr, [0, 1, 2])
        np.testing.assert_array_equal(va, [3, 4, 5])
        for col in (s.ids, s.groups, s.apps):
            col[-1] = 0
            with self.assertRaises(ValueError):
                f.split(s, 0)
            col[-1] = 5

    def test_group_normalization(self):
        rng = np.random.default_rng(375)
        a = rng.normal(size=(10, 24, 14, 8)).astype("f")
        s = SimpleNamespace(
            ratings=rng.normal(size=(10, 3)).astype("f"),
            features=(a,),
            marks=np.full((10, 4, 24, 14), 1 / 336, dtype="f"),
        )
        train = np.arange(7)
        batch = f.prepare(s, train, "cpu")
        s.ratings[7:] += 400
        s.marks[7:] = 0
        a[7:] += 1000
        other = f.prepare(s, train, "cpu")
        for idx in (3, 4, 6, 7):
            self.assertTrue(torch.equal(batch[idx], other[idx]))
        self.assertTrue(torch.equal(batch[0][0][:7], other[0][0][:7]))
        self.assertTrue(torch.equal(batch[5][:7], other[5][:7]))

    def test_no_improvement_when_interval_overlaps_zero(self):
        stats = {name: dict(appPairAccuracy=0.6) for name in ("vision", "panel")}
        contrasts = {"vision": {k: dict(delta=0.01, lo=-0.01) for k in ["rmse", "spearman"]}}
        row = review.gate(stats, contrasts)
        self.assertTrue(row["accuracy"] and row["order"] and row["matched"])
        self.assertFalse(row["interval"])


if __name__ == "__main__":
    unittest.main()
