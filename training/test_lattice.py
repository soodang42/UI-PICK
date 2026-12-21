"""Small CPU probes for conditional layout generation. No UI or data files."""

import unittest

if __name__ == "__main__":
    from training import lattice_model as m
    from training.lattice_model import torch, brief, slots, np


@unittest.skipUnless(__name__ == "__main__", "Requires optional training environment")
class Geometry(unittest.TestCase):
    def setUp(self):
        torch.set_num_threads(1)
        torch.manual_seed(113)
        self.y = torch.zeros((4, brief.LABELS), dtype=torch.long)
        self.y[:, 0] = torch.tensor([0, 1, 4, 10])
        self.y[:, 2] = torch.tensor([0, 2, 7, 1])
        self.labels, self.rank = slots.describe(self.y, 12)
        self.words = torch.randn(4, brief.D)
        xyz = torch.randint(0, m.Q, (4, 12, 2))
        self.boxes = torch.stack((xyz, xyz + 1), -1).flatten(2)
        self.obs = (self.labels > 0) & (torch.arange(12) % 2 == 0)

    def test_roundtrip(self):
        all_rows = torch.tensor([[x, y, 0, 48] for x in range(48) for y in range(x + 1, 49)])
        for rect in (all_rows, all_rows[:, [2, 3, 0, 1]], self.boxes):
            self.assertTrue(torch.equal(rect, m.inverse(m.components(rect))))

    def test_masks(self):
        for _ in range(100):
            a = m.mask(self.labels)
            self.assertFalse((a & (self.labels == 0)).any())
            self.assertTrue((((self.labels > 0) & ~a).sum(1) > 0)[1:].all())

    def test_hidden_coordinates_do_not_leak(self):
        for kind in m.KINDS:
            net = m.Net(kind, 64, 2).eval()
            state = net.state(self.y, self.words, self.labels, self.rank)
            truth = m.components(self.boxes)
            x = torch.where(self.obs[..., None], truth, torch.full_like(truth, 17))
            noise = torch.randn(4, 12, 4, m.Q)
            with torch.no_grad():
                a, first = net(state, truth, self.obs, noise=noise)
                b, second = net(state, x, self.obs, noise=noise)
            torch.testing.assert_close(first, second, rtol=0, atol=0)
            self.assertTrue(torch.equal(a, b))
            torch.testing.assert_close(
                first.exp().sum(-1), torch.ones_like(first[..., 0]), atol=1.0e-5, rtol=1.0e-5
            )

    def test_earlier_axes_do_not_see_later_ones(self):
        for kind in m.KINDS:
            net = m.Net(kind, 64, 1).eval()
            state = net.state(self.y, self.words, self.labels, self.rank)
            known = m.components(self.boxes)
            truth = known.clone()
            altered = truth.clone()
            altered[..., 2:] = 1
            with torch.no_grad():
                _, p = net(state, known, self.obs, truth=truth)
                _, q = net(state, known, self.obs, truth=altered)
            torch.testing.assert_close(p[..., :3, :], q[..., :3, :])

    def test_training(self):
        for kind in m.KINDS:
            net = m.Net(kind, 64, 2)
            for a in (self.obs, torch.zeros_like(self.obs)):
                net.zero_grad()
                err = m.objective(net, self.y, self.words, self.labels, self.rank, self.boxes, a)
                self.assertEqual(err[0].item(), 0)
                self.assertTrue((err[1:] > 0).all())
                err.mean().backward()
                for name, p in net.named_parameters():
                    self.assertTrue(p.grad is not None and torch.isfinite(p.grad).all(), name)

    def test_inventory_and_reproducibility(self):
        for kind in m.KINDS:
            net = m.Net(kind, 64, 2).eval()
            a = m.draw(net, self.y, self.words, 12, 3129)
            b = m.draw(net, self.y, self.words, 12, 3129)
            self.assertTrue(torch.equal(a, b))
            self.assertFalse(torch.equal(a, m.draw(net, self.y, self.words, 12, 997)))
            np.testing.assert_array_equal(brief.inventory(a.numpy()), self.y.numpy())
            live = a[..., 0] > 0
            q = a[live]
            self.assertTrue((q[:, 1::2] < q[:, 2::2]).all())
            self.assertGreaterEqual(int(q.min()), 0)
            self.assertLessEqual(int(q.max()), 48)
            self.assertFalse(a[~live].any())

    def test_beyond_training_length(self):
        y = self.y[-1:].clone()
        y[0, 0] = y[0, 1] = 69
        net = m.Net("guides", 64, 1).eval()
        n = int(y.sum())
        out = m.draw(net, y, self.words[:1], n, 8, steps=3)
        np.testing.assert_array_equal(brief.inventory(out.numpy()), y.numpy())
        with self.assertRaises(ValueError):
            m.draw(net, y, self.words[:1], n - 1, 8, steps=3)
        self.assertEqual(m.draw(net, y * 0, self.words[:1], 0, 8).shape, (1, 0, 5))

    def test_known_output_does_not_require_new_input(self):
        net = m.Net("guides", 64, 1)
        with self.assertRaises(ValueError):
            m.draw(net, self.y, self.words, 12, 711)
        with self.assertRaises(ValueError):
            m.draw(net.eval(), self.y, self.words, 12, 711, steps=0)


if __name__ == "__main__":
    unittest.main()
