"""Synthetic CPU tests. Run python -B -X utf8 -m training.test_outline.

No corpus, trained weights, encoder, optimizer step or sample output.
Discovery in unrelated environments does not import the model stack.
"""

import math
import os
import unittest
from unittest.mock import patch

if __name__ == "__main__":
    os.environ.update(
        CUDA_VISIBLE_DEVICES="",
        HF_HUB_OFFLINE="1",
        HF_HUB_DISABLE_TELEMETRY="1",
        OMP_NUM_THREADS="1",
        MKL_NUM_THREADS="1",
        OPENBLAS_NUM_THREADS="1",
    )
    from training import outline_model as m, outline_fit as fit
    from training.outline_model import torch, np, brief

    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)


def batch():
    # The same role can repeat. Invalid coordinates under padding must be
    # erased before quantization. Include a singleton and an empty screen.
    return np.asarray(
        [
            [[3, 4, 8, 2, 5], [1, 6, 9, 3, 8], [0, 4, -1, 12, 90], [3, 0, 4, 2, 5]],
            [[0, 0, 0, 0, 0], [13, 0, 48, 0, 48], [0, 0, 0, 0, 0], [0, 0, 0, 0, 0]],
            [[0, 0, 0, 0, 0]] * 4,
        ],
        dtype=np.int64,
    )


def inputs(rows):
    counts = torch.tensor(brief.inventory(rows))
    kind, order = m.describe(counts, rows.shape[1])
    boxes = torch.tensor(m.order_targets(rows)[..., 1:], dtype=torch.float32)
    text = torch.randn(len(rows), brief.D)
    return counts, text, kind, order, boxes


def field():
    net = m.Field(width=32, blocks=2).eval()
    with torch.no_grad():
        for block in net.layers:
            block.affine.weight.normal_(std=0.03)
    return net


class Probe:
    """Deterministic field that records only the interface to the sampler."""

    training = False

    def __init__(self, velocity):
        self.velocity = velocity
        self.calls = []

    def context(self, *args):
        self.conditions = args
        return args

    def __call__(self, z, t, context):
        self.calls.append((z.clone(), t.clone()))
        return self.velocity(z, t)


@unittest.skipUnless(__name__ == "__main__", "Run explicitly in training environment")
class Outline(unittest.TestCase):
    def setUp(self):
        torch.manual_seed(913)

    def test_role_then_top_left_right_bottom_ties_are_canonical(self):
        first = [1, 9, 12, 6, 7]
        repeated = [2, 4, 6, 1, 4]
        ordered = [
            first,
            [2, 8, 9, 0, 5],
            [2, 3, 6, 1, 8],
            repeated,
            repeated,
            [2, 4, 6, 1, 8],
            [2, 4, 7, 1, 3],
            [13, 0, 1, 0, 1],
        ]
        source = np.array([ordered + [[0, 7, 1, 22, 12]]])
        expected = np.array([ordered + [[0] * 5]])
        rng = np.random.default_rng(44)
        for _ in range(8):
            raw = source[:, rng.permutation(source.shape[1])]
            before = raw.copy()
            np.testing.assert_array_equal(m.order_targets(raw), expected)
            np.testing.assert_array_equal(raw, before)

    def test_invalid_live_boxes_are_rejected_before_learning(self):
        for bad in (
            [-1, 1, 0, 2],
            [2, 2, 0, 1],
            [0, m.MESH + 1, 0, 1],
            [0, 1, -1, 2],
            [0, 1, 7, 5],
            [0, 1, 2, m.MESH + 1],
        ):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                m.order_targets([[[1, *bad]]])
        for shape in ((2, 5), (1, 1, 4)):
            with self.assertRaises(ValueError):
                m.order_targets(np.zeros(shape))
        for role in (-1, brief.LABELS + 1):
            raw = batch()
            raw[0, 0, 0] = role
            with self.assertRaises(ValueError):
                brief.inventory(raw)

    def test_count_only_slot_descriptors_include_zero_roles_and_padding(self):
        counts = torch.zeros(3, brief.LABELS, dtype=torch.long)
        counts[0, [1, 7, 12]] = torch.tensor([3, 1, 2])
        counts[2, 12] = 4
        tags, order = m.describe(counts, 8)
        for i, row in enumerate(counts.tolist()):
            expected, roles = [], []
            for role, num in enumerate(row, 1):
                for j in range(num):
                    roles.append(role)
                    expected.append(
                        [
                            (2 * j + 1) / num - 1,
                            math.log1p(num),
                            math.log1p(j),
                            math.log(num - j),
                            float(j == 0),
                            float(j == num - 1),
                        ]
                    )
            self.assertEqual(tags[i].tolist(), roles + [0] * (8 - len(roles)))
            torch.testing.assert_close(order[i], torch.tensor(expected + [[0.0] * 6] * (8 - len(roles))))

    def test_target_coordinates_and_app_identity_never_enter_slot_context(self):
        raw = batch()[:2]
        other = raw[:, ::-1].copy()
        other[..., 1:] = [9, 12, 10, 15]
        words = np.random.default_rng(2).normal(size=(4, brief.D)).astype("f")
        ids = np.array([[[0, 1]], [[2, 3]]])
        net = field()
        contexts = []
        for rect, groups in ((raw, [4, 5]), (other, [312, 40])):
            with patch.object(fit.data, "load", return_value=(words, ids, np.array(groups), rect)):
                samples = fit.source("train", "cpu")
            args = samples.batch(samples.features("whole", 517), [0, 1], 4)
            np.testing.assert_array_equal(args[2].numpy(), m.order_targets(rect)[..., 0])
            contexts.append((net.context(*args[:4]), args[-1]))
        self.assertFalse(torch.equal(contexts[0][1], contexts[1][1]))
        torch.testing.assert_close(contexts[0][0], contexts[1][0], rtol=0, atol=0)
        with patch.object(fit.data, "load") as load, self.assertRaises(ValueError):
            fit.source("test", "cpu")
        load.assert_not_called()

    def test_at_stage_zero_noise_is_not_sorted_by_ground_truth(self):
        counts, text, tags, order, target = inputs(batch())
        noise = torch.randn_like(target)
        probe = Probe(lambda z, _: torch.zeros_like(z))
        losses = []
        for areas in (target, target.flip(1)):
            losses.append(
                m.objective(probe, counts, text, tags, order, areas, noise, torch.zeros(len(counts), 1))
            )
            torch.testing.assert_close(probe.calls[-1][0], noise, rtol=0, atol=0)
        self.assertFalse(torch.equal(*losses))

    def test_field_equivariance_and_padding_independence(self):
        net = field()
        counts, words, tags, order, _ = inputs(batch()[:1])
        noise = torch.randn(1, 4, 4)
        stage = torch.tensor([[0.48]])
        result = net(noise, stage, net.context(counts, words, tags, order))
        noise[:, -1] += 250.0
        order[:, -1] += 13.0
        perm = [2, 0, 3, 1]
        after = net(noise[:, perm], stage, net.context(counts, words, tags[:, perm], order[:, perm]))
        torch.testing.assert_close(after[:, [1, 3, 0]], result[:, :3], rtol=1e-5, atol=2e-6)
        blank = net(noise, stage, net.context(counts, words * 0, tags, order))
        self.assertFalse(torch.allclose(blank[:, :3], result[:, :3]))

    def test_loss_screen_normalization_empty_and_perfect_endpoint(self):
        counts, words, tags, order, target = inputs(batch())
        noise = torch.randn_like(target)
        clean = m.flow.geometry(target)
        # A constant +2 velocity error on each valid coordinate costs 4
        # independently of the number of slots. Padding errors cost nothing.
        error = torch.where(tags > 0, 2.0, 777.0)[..., None]
        probe = Probe(lambda z, _: clean - noise + error)
        for t in (0.0, 1.0):
            loss = m.objective(
                probe, counts, words, tags, order, target, noise, torch.full((len(counts), 1), t)
            )
            torch.testing.assert_close(loss, torch.tensor([4.0, 4.0, 0.0]))
        perfect = Probe(lambda z, _: clean - noise)
        got = m.objective(
            perfect, counts, words, tags, order, target, noise, torch.tensor([[0.17], [0.91], [0.52]])
        )
        torch.testing.assert_close(got, torch.zeros(3), rtol=0, atol=1e-6)

    def test_auxiliary_penalty_uses_predicted_endpoint_and_squared_time(self):
        args = inputs(batch()[1:2])
        noise = m.flow.geometry(args[-1])
        velocity = torch.zeros_like(noise)
        velocity[:, 0, 0] = -0.7
        probe = Probe(lambda z, _: velocity)
        stage = torch.tensor([[0.5]])
        plain = m.objective(probe, *args, noise, stage, relations=False)
        with_term = m.objective(probe, *args, noise, stage)
        # A full-width target moves .7 * .5 / 3.5 = .1 over the left edge.
        torch.testing.assert_close(plain, torch.tensor([0.7**2 / 4]))
        torch.testing.assert_close(with_term - plain, torch.tensor([0.5**2 * 0.75 * 0.1]))

    def test_gradients_reach_context_but_not_empty_or_padded_items(self):
        net = field()
        counts, words, tags, order, areas = inputs(batch())
        noise = torch.randn_like(areas, requires_grad=True)
        stage = torch.tensor([[0.3], [0.71], [0.91]])
        loss = m.objective(
            net,
            counts,
            words.requires_grad_(),
            tags,
            order.requires_grad_(),
            areas.requires_grad_(),
            noise,
            stage,
        )
        self.assertEqual(float(loss[-1].detach()), 0.0)
        loss.sum().backward()
        for name, param in net.named_parameters():
            self.assertIsNotNone(param.grad, name)
            self.assertTrue(torch.isfinite(param.grad).all(), name)
        for layer in (net.note, net.global_code, net.index, net.local, net.time, net.tag, net.head):
            self.assertTrue(any(p.grad.abs().sum() > 0 for p in layer.parameters()))
        self.assertEqual(torch.count_nonzero(net.tag.weight.grad[0]).item(), 0)
        self.assertGreater(float(words.grad[0].abs().sum()), 0.0)
        self.assertEqual(torch.count_nonzero(words.grad[-1]).item(), 0)
        for x in (noise, order, areas):
            self.assertTrue(torch.isfinite(x.grad).all())
            self.assertEqual(torch.count_nonzero(x.grad[tags == 0]).item(), 0)
            self.assertGreater(float(x.grad[tags > 0].abs().sum()), 0.0)

    def test_loss_and_parameter_gradients_ignore_extra_slots_and_their_noise(self):
        net = field()
        counts, words, _, _, target = inputs(batch()[:1])
        active = target[:, :3]
        noise = torch.randn_like(active)
        stage = torch.tensor([[0.67]])

        def evaluate(extra):
            tags, ordinal = m.describe(counts, 3 + extra)
            areas = torch.cat([active, torch.full((1, extra, 4), 40.0)], dim=1)
            z = torch.cat([noise, torch.randn(1, extra, 4) * 15], dim=1)
            loss = m.objective(net, counts, words, tags, ordinal, areas, z, stage)
            return loss, torch.autograd.grad(loss.sum(), tuple(net.parameters()))

        exact = evaluate(0)
        for extra in (1, 5, 12):
            torch.testing.assert_close(evaluate(extra), exact, atol=5e-6, rtol=1e-5)

    def test_midpoint_draw_preserves_exact_slot_order_and_has_no_random_side_effect(self):
        counts, text, tags, _, target = inputs(batch())
        target[0, [1, 2]] = target[0, [2, 1]]  # reverse reading order within role 3
        # Integrating v(t)=t from 0 to 1 adds exactly 1/2 to each coordinate.
        start = m.flow.geometry(target) - 0.5
        original = start.clone()
        probe = Probe(lambda z, t: t[..., None].expand_as(z))
        before = torch.random.get_rng_state()
        with (
            patch.object(m, "order_targets", side_effect=AssertionError),
            patch.object(brief, "inventory", side_effect=AssertionError),
        ):
            result = m.draw(probe, counts, text, start, steps=2)
        self.assertTrue(torch.equal(before, torch.random.get_rng_state()))
        self.assertTrue(torch.equal(original, start))
        self.assertEqual([float(t[0, 0]) for _, t in probe.calls], [0.0, 0.25, 0.5, 0.75])
        self.assertTrue(torch.equal(result[..., 0], tags))
        self.assertTrue(torch.equal(result[..., 1:], target))

    def test_draw_respects_membership_across_extra_capacity_and_batch_order(self):
        net = field()
        counts, words, _, _, _ = inputs(batch())
        noise = torch.randn(3, 4, 4)
        base = m.draw(net, counts, words, noise, steps=3)
        bigger = torch.cat((noise, torch.randn(3, 5, 4)), 1)
        bigger[m.describe(counts, 9)[0] == 0] += 35
        perm = [1, 2, 0]
        out = m.draw(net, counts[perm], words[perm], bigger[perm], steps=3)
        self.assertTrue(torch.equal(base[perm], out[:, :4]))
        self.assertFalse(out[:, 4:].any())
        self.assertFalse(base[-1].any())
        empty = m.draw(net, counts[-1:], words[-1:], noise[-1:, :0])
        self.assertEqual(tuple(empty.shape), (1, 0, 5))

    def test_draw_refuses_discard_and_keeps_more_than_source_screen_cap(self):
        net = field()
        cap = brief.data.CAP
        counts = torch.zeros(2, brief.LABELS, dtype=torch.long)
        counts[0, [0, 12]] = torch.tensor([cap, 7])
        counts[1, 3] = 2
        words = torch.randn(2, brief.D)
        noise = torch.randn(2, cap + 7, 4)
        with self.assertRaises(ValueError):
            m.draw(net, counts, words, noise[:, :-1], steps=1)
        result = m.draw(net, counts, words, noise, steps=1)
        np.testing.assert_array_equal(brief.inventory(result.numpy()), counts.numpy())
        used = result[result[..., 0] > 0]
        self.assertTrue((used[:, 1::2] < used[:, 2::2]).all())
        self.assertTrue(((used[:, 1:] >= 0) & (used[:, 1:] <= m.MESH)).all())

    def test_rejects_dropout_bad_roles_invalid_steps_and_nonfinite_motion(self):
        net = field()
        counts, words, _, _, areas = inputs(batch())
        bad = counts.clone()
        bad[0, 3] = -1
        for c, z, steps in (
            (counts, areas, 0),
            (bad, areas, 1),
            (counts[:, :-1], areas, 1),
            (counts, areas[:1], 1),
            (counts, areas[..., :3], 1),
        ):
            with self.assertRaises(ValueError):
                m.draw(net, c, words, z, steps=steps)
        with self.assertRaises(ValueError):
            m.draw(net.train(), counts, words, areas, steps=1)
        with self.assertRaises(FloatingPointError):
            m.draw(Probe(lambda z, t: z * float("nan")), counts, words, areas, steps=1)


if __name__ == "__main__":
    unittest.main(verbosity=2)
