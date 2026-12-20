"""Synthetic contract checks. Never read a picture or rating."""

import unittest

if __name__ == "__main__":
    from training import focal_review as r
    from training.focal_review import np, m, torch, metric


@unittest.skipUnless(__name__ == "__main__", "Training dependencies")
class Subject(unittest.TestCase):
    def setUp(self):
        torch.manual_seed(7)
        torch.set_num_threads(2)

    def test_mass_conserved(self):
        for ratio in (0.36, 1.0, 1.75, 3.35):
            edges = metric.basis(ratio, [[0, 0, 0.5, 0.5, 1.0], [0.5, 0.5, 0.75, 1.0, 0.5]], 16)
            expected = min(ratio, 1 / ratio) * (1 - 0.25 - 0.0625)
            np.testing.assert_allclose(edges.mean(1), expected, rtol=1e-6)

    def test_central_if_uncertain(self):
        a = np.full((5, len(metric.POS)), 0.5)
        a[0, -1] = 0.51
        a[1, -1] = 0.6
        choice = metric.rule(a, 0.025)
        self.assertEqual(choice.tolist(), [0, len(metric.POS) - 1, 0, 0, 0])

    def test_confident_displacement(self):
        for ratio in (0.5, 2.0):
            vectors = metric.basis(ratio, [], 16)
            x = np.zeros((16, 16))
            x[14, 14] = 1
            got = metric.rule(vectors @ x.ravel(), 0.01)
            self.assertGreater(metric.POS[got], 0.5)
            y = x[::-1, ::-1]
            got = metric.rule(vectors @ y.ravel(), 0.01)
            self.assertLess(metric.POS[got], 0.5)

    def test_label_disagreements(self):
        a = np.zeros((2, 2, m.data.TARGET, m.data.TARGET))
        a[0, 0, 10, 12] = 1
        a[0, 1, 10, 10:13] = 1
        out, ok = metric.label({"roi": a})
        self.assertEqual(ok.tolist(), [True, False])
        np.testing.assert_allclose(out.sum(-1), [1, 0])
        self.assertAlmostEqual(out[0].max(), 2 / 3)

    def test_uniform_all_zero_or_square(self):
        for ratio in (1.0, 1.2):
            a = metric.basis(ratio, [], 16)
            self.assertEqual(metric.rule(a.mean(1), 0.01), 0)
            self.assertEqual(metric.rule(a.sum(1) * 0, 0.01), 0)
        self.assertTrue(np.all(metric.basis(1, [], 16) == 1))

    def test_gradient(self):
        x = torch.rand(4, 3, 32, 32)
        truth = torch.ones(4, 16, 16)
        teacher = torch.randn(4, 384, 16, 16)
        feat, y, z = m.augment(x, truth, teacher, torch.Generator().manual_seed(99))
        self.assertEqual(feat.shape, (4, 17, 16, 16))
        for kind in m.TYPES:
            net = m.Map(kind)
            loss = m.objective(net, feat, y, z)
            loss.backward()
            self.assertTrue(all(torch.isfinite(p.grad).all() for p in net.parameters()))
            self.assertEqual(len(m.weights(net)["blocks"]), m.DEPTH[kind])
            self.assertNotIn("transfer", m.weights(net))
            torch.testing.assert_close(m.score(net, feat).sum((1, 2)), torch.ones(4))


if __name__ == "__main__":
    unittest.main()
