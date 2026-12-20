"""Safety and symmetry controls for conditional style completion."""

import unittest

if __name__ == "__main__":
    from training import style_bridge as m
    from training.style_bridge import np, torch


@unittest.skipUnless(
    __name__ == "__main__", "Run independently with python -m training.test_style_bridge"
)
class BridgeTests(unittest.TestCase):
    def setUp(self):
        torch.set_num_threads(1)
        torch.manual_seed(23)
        count = torch.tensor([5, 7, 9])
        ok = torch.arange(10) < count[:, None]
        fields = torch.randn(3, 10, 10)
        self.batch = (torch.randint(0, 13, (3, 10)), torch.randn(3, 10, 6), fields, ok)
        self.fixed = m.condition(
            ok, torch.rand_like(ok, dtype=torch.float), torch.tensor([[0.0], [0.01], [0.4]])
        )
        self.noise = torch.randn_like(fields)
        self.assertEqual(self.fixed.sum(1).tolist(), [0, 1, 3])

    def test_unrevealed_targets_and_padding_are_never_inputs(self):
        role, geom, fields, ok = self.batch
        for arch in m.ARCHS:
            model = m.Bridge(arch, 32, 2).eval()
            expected = m.draw(model, self.batch, self.fixed, self.noise, steps=3)

            def randomize(z):
                return torch.where(ok[..., None], z, torch.randn_like(z) * 3)

            alt = (
                torch.where(ok, role, 15),
                randomize(geom),
                torch.where(self.fixed[..., None], fields, torch.randn_like(fields) * 3),
                ok,
            )
            got = m.draw(model, alt, self.fixed, randomize(self.noise), steps=3)
            torch.testing.assert_close(got, expected, atol=1e-5, rtol=1e-5)
            self.assertTrue(torch.equal(fields[self.fixed], got[self.fixed]))
            self.assertTrue(torch.equal(got[~ok], torch.zeros_like(got[~ok])))

    def test_element_order_provides_no_shortcut(self):
        order = torch.randperm(10)
        for arch in m.ARCHS:
            model = m.Bridge(arch, 32, 2).eval()
            expected = m.draw(model, self.batch, self.fixed, self.noise, steps=4)
            alt = tuple(t[:, order] for t in self.batch)
            actual = m.draw(model, alt, self.fixed[:, order], self.noise[:, order], steps=4)
            torch.testing.assert_close(actual, expected[:, order], rtol=1e-4, atol=1e-5)

    def test_no_shared_pixels(self):
        # Third box touches, but does not intersect the first in native pixels.
        boxes = np.array(
            [[0, 0.25, 0, 0.5], [0.1, 0.8, 0.1, 0.8], [0.25, 0.50, 0.5, 0.75], [0.8, 1.0, 0, 0.25]]
        )
        info = np.ones((len(boxes), 3), dtype=int)
        ids = m.independent(boxes, info, minimum=2)[0]
        self.assertEqual(ids.tolist(), [0, 2, 3])
        altered = boxes.copy()
        altered[2] = [0.249, 0.50, 0.499, 0.75]
        ids = m.independent(altered, info, minimum=2)[0]
        self.assertEqual(len(ids), 2)

    def test_no_anchor_and_full_anchor(self):
        valid = self.batch[3]
        all_ids = m.condition(valid, torch.rand(valid.shape), torch.ones(3, 1))
        self.assertTrue(torch.equal((valid & ~all_ids).sum(1), torch.ones(3, dtype=torch.int64)))
        self.assertFalse((all_ids & ~valid).any())


if __name__ == "__main__":
    unittest.main()
