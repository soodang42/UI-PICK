"""Synthetic exposure checks, without pictures or access to experiment records."""

from training import move_review as evaluation
from training.move_review import np, torch, data, core, fit
import unittest


class Motion(unittest.TestCase):
    def test_center_on_no_gain(self):
        z = np.zeros((5, 30, 15, 3))
        pos = core.position(z, 1, 0.01)
        np.testing.assert_array_equal(pos, 0)
        z[..., 8, 0] = 0.01
        np.testing.assert_array_equal(core.position(z, 1, 0.01), 0)

    def test_loss_can_prevent_a_risky_change(self):
        a = np.zeros((2, 1, 15, 3))
        a[..., 3, 0] = 0.05
        a[1, 0, 3, 1] = 0.02
        a[1, 0, 3, 2] = 0.4
        np.testing.assert_array_equal(core.position(a, 1, 0.01), [[3], [0]])

    def test_position_controls_are_immutable(self):
        z = np.random.default_rng(5).normal(size=(3, 6, 15, 3))
        x = z.copy()
        core.position(z, 0.4, 0.01)
        np.testing.assert_array_equal(z, x)

    def test_shared_operator(self):
        rng = np.random.default_rng(218)
        a = rng.uniform(size=(4, 5, 256))
        a /= a.sum(-1, keepdims=True)
        basis = rng.uniform(size=(6, 15, 256))
        ref = a[:, 0, :]
        x = data.describe(a, ref, ref, basis)
        y = data.describe(a, ref, ref, np.broadcast_to(basis, (4, *basis.shape)))
        np.testing.assert_allclose(x, y, atol=1.0e-6)
        self.assertEqual(x.shape, (4, 6, 15, 24))
        np.testing.assert_array_equal(x[:, :, 0, 4:12], 0.0)

    def test_group_selection(self):
        f = data.Sample(np.repeat(np.arange(3), 2), None, None, np.array([True] * 5 + [False]))
        tr, va = fit.split(f, 0)
        np.testing.assert_array_equal(tr, [2, 3, 4])
        np.testing.assert_array_equal(va, [0, 1])
        self.assertRaises(ValueError, fit.split, f, 4)

    def test_cost_sign_and_misplacement(self):
        y = np.full((3, 1, 15), 0.8)
        y[1, 0, 3] = 0.4
        y[2, 0, 3] = 1.0
        sample = data.Sample(np.arange(3), None, y, np.array([True, True, True]))
        s = evaluation.aggregate(sample, np.array([[0], [3], [3]]))
        self.assertAlmostEqual(s["damaged"], 1 / 3)
        self.assertAlmostEqual(s["gain"], -0.2 / 3)
        self.assertLess(s["objective"], s["gain"])
        self.assertRaises(ValueError, evaluation.aggregate, sample, np.array([[0], [3], [15]]))

    def test_rule_keeps_baselines(self):
        values = dict(
            mode="photo", objective=0.2, damaged=0.01, sheets={"a": -0.001, "b": 0.1, "c": 0.1}
        )
        self.assertTrue(evaluation.allowed(values, 0, 0))
        self.assertFalse(evaluation.allowed(values, 0.21, 0))
        self.assertFalse(evaluation.allowed(values, 0, 0.21))
        self.assertFalse(evaluation.allowed({**values, "mode": "sham"}, 0, 0))
        self.assertFalse(evaluation.allowed({**values, "damaged": 0.06}, 0, 0))

    def test_finite_gradients(self):
        m = core.Cost()
        x = torch.randn(7, 15, 24)
        y = torch.rand(7, 15)
        v = m(x)
        self.assertEqual(v.shape, (7, 15, 3))
        loss = core.target_loss(v, y, "art")
        loss.backward()
        self.assertTrue(all(torch.isfinite(p.grad).all() for p in m.parameters()))


if __name__ == "__main__":
    torch.set_num_threads(2)
    unittest.main()
