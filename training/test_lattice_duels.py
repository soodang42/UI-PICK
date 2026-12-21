"""Validate permutation equivariance and no contamination of proposal scores."""

import unittest

if __name__ == "__main__":
    from training import lattice_rank as rank
    from training.lattice_rank import d, torch, np, brief


@unittest.skipUnless(__name__ == "__main__", "Requires optional training environment")
class Study(unittest.TestCase):
    def setUp(self):
        torch.set_num_threads(1)
        torch.manual_seed(881)
        self.net = d.Scorer().eval()
        self.count = torch.tensor([[0, 1, 0], [2, 2, 4], [0, 3, 2]], dtype=torch.long)
        self.count = torch.nn.functional.pad(self.count, (0, 10))
        tags, ordinal = d.geom.slots.describe(self.count, 10)
        self.x = torch.randn(3, brief.D)
        p = torch.randint(0, 40, (3, 10, 2))
        self.box = torch.stack([p, p + 4], -1).flatten(-2).float() * (tags > 0)[..., None]
        self.dec = d.geom.Net("masked", 64, 1).eval()
        self.args = [self.count, self.x, tags, ordinal, self.box]
        self.fields, self.keep, _ = d.supervised(
            self.dec, self.args, torch.Generator().manual_seed(1033)
        )

    def test_pool(self):
        self.assertEqual(self.fields[-1].shape, (3, d.SAMPLES + 1, 4))
        a, b, c = torch.rand(3, 4).mul(40).long()
        a[0] = 1
        b[0] = 4
        c[0] = 7
        v = torch.stack([a, b, a, a, c, b])[None]
        self.assertEqual(d.unique(v).tolist(), [[True, True, False, False, True, False]])

    def test_antispoof(self):
        # Even changing every concealed coordinate cannot influence proposal
        # identities or their conditional representations.
        words, kind, roles, gold, shown, pool = self.fields
        edited = torch.where(shown[..., None], gold, torch.zeros_like(gold))
        scores = self.net(*self.fields)
        other = self.net(words, kind, roles, edited, shown, pool)
        torch.testing.assert_close(other, scores)
        revised, _, _ = d.supervised(
            self.dec, self.args[:-1] + [edited], torch.Generator().manual_seed(1033)
        )
        torch.testing.assert_close(revised[-1][:, 1:], pool[:, 1:])

    def test_permutation(self):
        words, kind, roles, gold, shown, pool = self.fields
        p = torch.randperm(pool.shape[1])
        ix = torch.randperm(gold.shape[1])
        scores = self.net(*self.fields)
        z = self.net(words, kind, roles[:, ix], gold[:, ix], shown[:, ix], pool[:, p])
        torch.testing.assert_close(z, scores[:, p], rtol=1.0e-5, atol=1.0e-5)

    def test_uniform(self):
        z = d.quality(torch.zeros(1, 4), torch.tensor([[True, True, False, True]]))
        np.testing.assert_allclose(z.detach().numpy(), [[0.5, 1 / 3, 2, np.log(3)]], atol=1.0e-5)

    def test_backward(self):
        scores = self.net(*self.fields)
        self.assertTrue(torch.isfinite(scores).all())
        loss = d.objective(scores, self.keep).mean()
        loss.backward()
        self.assertTrue(
            all(w.grad is not None and torch.isfinite(w.grad).all() for w in self.net.parameters())
        )

    def test_match(self):
        # Check optimized sampling of one hidden element against full decoding.
        words, kind, roles, gold, shown, pool = self.fields
        selected = (~shown & (roles > 0)).long().argmax(1)
        z = d.hidden(self.dec, words, self.count, roles, self.args[3], gold, shown, selected)
        truth = d.geom.components(gold)
        context = self.dec.state(self.count, words, roles, self.args[3])
        _, ref = self.dec(context, truth, shown, truth=truth)
        ix = torch.arange(len(z))
        _, p = self.dec.axes(z[:, None], None, None, truth=truth[ix, selected][:, None])
        torch.testing.assert_close(p[:, 0], ref[ix, selected], atol=1.0e-5, rtol=1.0e-5)


if __name__ == "__main__":
    unittest.main()
