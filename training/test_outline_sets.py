"""No private data, GPU or service needed for the multi-sample contract."""

import unittest

if __name__ == "__main__":
    from training import outline_review as judge, outline_sets as sets, outline_sample as draw
    from training.outline_fit import m, torch, np, brief
    from training import utility_review as utility


@unittest.skipUnless(__name__ == "__main__", "Training environment")
class Multi(unittest.TestCase):
    def setUp(self):
        torch.manual_seed(101)
        torch.set_num_threads(2)

    def test_near_duplicate_is_postponed(self):
        x = torch.zeros(2, 24, 13, dtype=torch.long)
        x[:, :2, 0] = 5
        for i in range(2, 24):
            x[:, i, 1 + (i % 12)] = i
        value = torch.linspace(0.75, 0.60, steps=24)[None].expand(2, -1)
        rank = sets.options(x, value)
        self.assertEqual(rank.shape, (2, 4, 9))
        self.assertTrue((rank[:, -1, 0] == 0).all())
        self.assertTrue((rank[:, -2, 1] == 1).all())
        self.assertTrue((rank[:, -1, 1] != 1).all())
        for line in rank.flatten(0, 1):
            self.assertEqual(len(torch.unique(line)), 9)

    def test_selection_blind_to_reference(self):
        net = brief.Model("chain").eval()
        scorer = utility.u.Utility().eval()
        bank = {("short", s): (net, scorer) for s in sets.SEEDS}
        text = torch.randn(6, brief.D)
        eps = utility.seeds(len(text), 0, "cpu")
        a = sets.propose(bank, text, "short", eps)
        self.assertEqual(a.shape, (6, 4, 9, 13))
        for k in sets.SIZES:
            b = sets.metrics(a, torch.ones(6, 13), k)
            c = sets.metrics(a, torch.full((6, 13), 5), k)
            torch.testing.assert_close(b[..., 8:], c[..., 8:])
            self.assertTrue(torch.isfinite(b).all())
        self.assertTrue(torch.equal(a, sets.propose(bank, text, "short", eps)))

    def test_noise_unchanged_for_rare_large_inventories(self):
        small = draw.noise(71, 13, 7, "cpu")
        large = draw.noise(71, 13, 220, "cpu")
        torch.testing.assert_close(small, large[:, :7])

    def test_reject_bad_batches_and_fractional_counts(self):
        model = m.Field(width=32, blocks=1).eval()
        text = torch.randn(4, brief.D)
        for counts in (
            np.ones((4, 13), float) * 1.3,
            np.ones((4, 12), int),
            np.full((4, 13), -1),
            np.ones((7, 13), int),
        ):
            with self.assertRaises(ValueError):
                draw.synthesize(model, text, counts, 2)

    def test_zero_inventory_preserved(self):
        model = m.Field(width=32, blocks=1).eval()
        text = torch.randn(4, brief.D)
        counts = np.zeros((4, 13), int)
        result = draw.synthesize(model, text, counts, 123)
        self.assertEqual(result.shape, (4, 0, 5))

    def test_exact_pair_is_order_free(self):
        x = np.asarray([[[1, 0, 1, 1, 2], [1, 0, 2, 2, 3]], [[0] * 5, [0] * 5]], dtype=int)
        d, e, same = judge.spread(x, x[:, ::-1])
        self.assertTrue(same.all())
        self.assertAlmostEqual(float((d + e).sum()), 0)
        d, e, same = judge.spread(x, x[::-1])
        self.assertTrue((d == 1).all() and (e == 1).all() and not same.any())


if __name__ == "__main__":
    unittest.main()
