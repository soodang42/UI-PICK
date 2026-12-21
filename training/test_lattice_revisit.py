"""Numerical probes for collision-targeted resampling."""

import unittest

if __name__ == "__main__":
    from training import lattice_revisit as r, lattice_result as review
    from training.lattice_revisit import d, torch, np


@unittest.skipUnless(__name__ == "__main__", "Requires optional training environment")
class Test(unittest.TestCase):
    def test_fixed_roles_checks_every_draw_and_never_confuses_coordinates(self):
        bank = np.zeros((4, 9, 5, 5), dtype=np.uint8)
        bank[..., 0] = np.array([2, 2, 4, 6, 0])
        bank[2, -1, 1, 3] = 23
        review.fixed_roles(bank)
        bank[2, -1, 1, 0] = 3
        with self.assertRaises(ValueError):
            review.fixed_roles(bank)

    def setUp(self):
        torch.set_num_threads(1)
        torch.manual_seed(343)
        self.count = torch.tensor([[4, 1], [3, 0], [0, 1], [0, 0]])
        self.count = torch.nn.functional.pad(self.count, (0, 11))
        self.tags, _ = d.geom.slots.describe(self.count, 5)
        self.words = torch.randn(4, 384)
        self.grid = (self.tags > 0)[..., None] * torch.tensor([7, 19, 5, 10])
        self.grid[1, 1] = torch.tensor([22, 35, 6, 11])
        self.net = d.geom.Net("masked", 64, 1).eval()
        self.critic = d.Scorer().eval()
        self.raw = torch.cat([self.tags[..., None], self.grid], -1)

    def test_types(self):
        hit = r.risk(self.tags, self.tags, self.grid, self.grid)
        torch.testing.assert_close(hit[..., 0], (self.tags > 0).long())
        self.assertFalse(hit[..., 1].any())
        t = torch.tensor([1, 5, 7, 0])
        box = torch.tensor([[0, 10, 0, 10]]).expand(4, -1)
        z = r.risk(t, t, box, box + 5)
        self.assertFalse(z.any())
        z = r.risk(t, t, box, box + 4)
        self.assertEqual(z[:, 1].tolist(), [1, 0, 1, 0])
        self.assertFalse(z[:, 0].any())

    def test_choices(self):
        before = torch.tensor([[0, 1, 0], [1, 1, 0], [1, 0, 1]])
        after = torch.tensor([[[1, 0, 0], [0, 1, 0]], [[0, 0, 1], [0, 0, 0]], [[0, 0, 1], [0, 0, 0]]])
        idx, take = r.choose(after, before, torch.tensor([[1.0, 2.0], [2.0, 1.0], [2.0, 1.0]]))
        self.assertEqual(take.tolist(), [False, True, True])
        self.assertEqual(idx[1:].tolist(), [1, 0])

    def test_no_deletion(self):
        old = self.raw.clone()
        for scorer in (self.critic, None):
            result = r.revise(self.net, scorer, self.words, self.count, self.raw, 5566)
            self.assertTrue(torch.equal(result[..., 0], self.tags))
            self.assertTrue(torch.equal(result[2:], self.raw[2:]))
            self.assertTrue(torch.equal(old, self.raw))
            self.assertTrue((result[0, 0, 1:] != result[0, 1, 1:]).any())
            self.assertEqual(len(torch.unique(result[0, :4], dim=0)), 4)

    def test_reproducible(self):
        args = self.net, self.critic, self.words, self.count, self.raw, 373
        self.assertTrue(torch.equal(r.revise(*args), r.revise(*args)))

    def test_no_mutation_on_valid_layout(self):
        count = torch.zeros_like(self.count)
        count[:, 0] = 1
        raw = self.raw[:1, :1].expand(4, 1, -1)
        out = r.revise(self.net, self.critic, self.words, count, raw, 8)
        torch.testing.assert_close(raw, out)

    def test_reject_invalid_roles(self):
        with self.assertRaises(ValueError):
            r.revise(self.net, self.critic, self.words, self.count, self.raw.roll(1, 1), 324)


if __name__ == "__main__":
    unittest.main()
