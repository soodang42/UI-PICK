"""Distributional scoring checks with short synthetic inventories only."""

import unittest

if __name__ == "__main__":
    from training import outline_utility as u
    from training.outline_utility import torch, m


@unittest.skipUnless(__name__ == "__main__", "Training environment")
class Scores(unittest.TestCase):
    def setUp(self):
        torch.manual_seed(88)
        torch.set_num_threads(2)
        self.net = u.Utility()
        self.text = torch.randn(4, m.D)
        self.counts = torch.randint(0, 4, (4, m.LABELS))

    def test_exact_reward_at_anchors(self):
        # Recover the empirical posterior from a discrete probability law.
        y = torch.randint(0, 6, (20, m.LABELS))
        den = self.net.weight(y.sum(-1))
        label = torch.nn.functional.one_hot(y, m.BINS).float()
        role = torch.einsum("ba,bjk->ajk", den, label)
        tot = torch.nn.functional.one_hot(y.sum(-1), m.BINS).float().sum(0)
        truth = self.net.rewards(role[None].log(), tot[None].log())
        for i, a in enumerate(u.ANCHORS):
            exact = (
                2
                * torch.minimum(y[..., None], self.net.sizes[None, None])
                / (a + y.sum(-1))[:, None, None]
            ).mean(0)
            torch.testing.assert_close(truth[0, i], exact, atol=3e-6, rtol=1e-5)

    def test_rolewise_comparison(self):
        n = 3
        true = torch.zeros((n, m.LABELS), dtype=torch.long)
        true[:, 0] = 4
        true[:, 1] = 4
        with torch.no_grad():
            for p in self.net.parameters():
                p.zero_()
            self.net.prior.fill_(-100)
            self.net.prior.scatter_(-1, true[0][None, :, None].expand(len(u.ANCHORS), -1, 1), 0)
            self.net.sizebase.fill_(-100)
            self.net.sizebase[8] = 0
            props = torch.stack((true, true.roll(1, 1), true.roll(2, 1)), 1)
            s = self.net.eval().score(self.text[:n], props)
        torch.testing.assert_close(s, torch.tensor([[1.0, 0.5, 0.0]] * n))

    def test_gradient(self):
        value = self.net.loss(self.text, self.counts)
        self.assertEqual(value.shape, (4,))
        value.mean().backward()
        for p in self.net.parameters():
            self.assertTrue(torch.isfinite(p.grad).all())

    def test_consensus_not_permutation_dependent(self):
        labels = torch.randint(0, 5, (3, 7, m.LABELS))
        order = torch.randperm(7)
        torch.testing.assert_close(u.consensus(labels[:, order]), u.consensus(labels)[:, order])

    def test_determinism_and_membership(self):
        proposals = m.Model("chain").eval()
        self.net.eval()
        noise = torch.rand(4, 9, 14)
        a = u.best_three(proposals, self.net, self.text, noise)
        b = u.best_three(proposals, self.net, self.text, noise)
        self.assertTrue(torch.equal(a, b))
        pool = u.pool(proposals, self.text, noise)
        self.assertTrue((a[:, :, None] == pool[None]).all(-1).any(-1).all())
        self.assertTrue(torch.equal(a[0], pool[:, 0]))


if __name__ == "__main__":
    unittest.main()
