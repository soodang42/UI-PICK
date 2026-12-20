"""Data-free tests for autoregressive and joint count generators."""

import unittest

if __name__ == "__main__":
    from training import brief_model as m
    from training.brief_model import torch, np


@unittest.skipUnless(__name__ == "__main__", "Run separately in training environment")
class Inventory(unittest.TestCase):
    def setUp(self):
        torch.set_num_threads(2)
        torch.manual_seed(921)
        self.x = torch.randn(8, m.D)
        self.u = torch.rand(8, m.LABELS + 1)
        self.y = torch.randint(0, 12, (8, m.LABELS))

    def test_chain_only_observes_strict_prefix(self):
        net = m.Model("chain").eval()
        context = net.context(self.x)
        before = net.conditional(context, self.y)
        for j in range(m.LABELS):
            changed = self.y.clone()
            changed[:, j:] += 3
            after = net.conditional(context, changed)
            torch.testing.assert_close(before[:, : j + 1], after[:, : j + 1])

    def test_forward_draw_matches_conditional_probabilities(self):
        net = m.Model("chain").eval()
        sampled = net.sample(self.x, self.u).clone()
        probs = net.conditional(net.context(self.x), sampled).softmax(-1)
        drawn = (probs.cumsum(-1) < self.u[:, 1:, None]).sum(-1)
        self.assertTrue(torch.equal(sampled, drawn))

    def test_no_length_or_role_input_to_sampling(self):
        for kind in m.KINDS:
            model = m.Model(kind).eval()
            got = model.sample(self.x, self.u)
            perm = torch.randperm(8)
            other = model.sample(self.x[perm], self.u[perm])
            self.assertTrue(torch.equal(got[perm], other))
            self.assertEqual(got.shape, (8, 13))
            self.assertTrue((got >= 0).all())
            self.assertTrue(torch.isfinite(model.loss(self.x, self.y)).all())

    def test_blank_does_not_access_any_id(self):
        bogus = np.ones((2, 2), int) * 5000
        z = m.caption(self.x, bogus, "blank")
        self.assertEqual(float(z.abs().sum()), 0.0)

    def test_counts_include_unusual_inputs_and_not_padding(self):
        rect = np.zeros((3, 96, 5), int)
        rect[0, :5, 0] = [1, 1, 2, 3, 13]
        rect[1, :, 0] = 4
        rect[2, 0, 0] = 8
        v = m.inventory(rect)
        np.testing.assert_equal(v.sum(-1), [5, 96, 1])
        self.assertEqual(v[0, -1], 1)
        rect[1, 1, 0] = 14
        with self.assertRaises(ValueError):
            m.inventory(rect)

    def test_missing_inventory_penalized_instead_of_regenerated(self):
        y = torch.ones((3, 13), dtype=torch.long)
        x = y.clone()
        x[0] *= 0
        x[2] *= 9
        report = m.metrics(x, y)
        np.testing.assert_allclose(report[:, 0], [0, 1, 0.2])
        self.assertTrue(report[0, 5] and report[2, 6])
        self.assertTrue(report[1, 7])


if __name__ == "__main__":
    unittest.main()
