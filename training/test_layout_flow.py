"""Synthetic CPU checks. Run alone with python -B -m training.test_layout_flow.

No saved network, corpus, artwork or external service is required. Ordinary
test discovery must leave the local environment and torch state unchanged.
"""

import os
from pathlib import Path
import sys
from types import SimpleNamespace
import unittest
from unittest.mock import patch


def setUpModule():
    global np, torch, flow, audit, d
    if __name__ != "__main__":
        raise unittest.SkipTest("Standalone only: python -B -m training.test_layout_flow")
    deps = Path(__file__).resolve().parents[1] / ".local"
    if not (deps / "torch-deps/torch").is_dir():
        raise unittest.SkipTest("Local PyTorch dependencies unavailable")
    for key in (
        "OMP_NUM_THREADS",
        "OMP_THREAD_LIMIT",
        "MKL_NUM_THREADS",
        "OPENBLAS_NUM_THREADS",
        "BLIS_NUM_THREADS",
        "NUMEXPR_NUM_THREADS",
    ):
        os.environ[key] = "1"
    os.environ.update(CUDA_VISIBLE_DEVICES="", HF_HUB_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1")
    sys.path[:0] = [str(deps / name) for name in ("torch-deps", "ui-clip-deps")]
    import numpy as np
    import torch

    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.set_grad_enabled(False)
    # Keep the real layout, sampling and audit code, omit image encoders.
    sys.modules.update(
        {
            "training.interface_features": SimpleNamespace(),
            "training.visual_encoder": SimpleNamespace(LOCAL=deps, np=np),
            "training.appearance_mobile": SimpleNamespace(METADATA=None),
            "training.night_train": SimpleNamespace(awake=None),
        }
    )
    from training import layout_flow as flow, flow_audit as audit, sequence_data as d


def synthetic(*sizes):
    tokens, offsets = [], [0]
    for size in sizes:
        for i in range(size):
            y, x = divmod(i, 12)
            tokens.append((1 + i % 3, 3 * x, 3 * x + 2, 4 * y, 4 * y + 3))
        tokens.append(d.END)
        offsets.append(len(tokens))
    flags = np.zeros((len(sizes), len(d.CONTROL)), dtype=np.uint8)
    flags[:, 0] = 1
    return (
        np.asarray(tokens, np.uint8),
        np.asarray(offsets),
        flags,
        np.zeros(len(sizes)),
        np.arange(len(sizes)),
    )


class LayoutFlow(unittest.TestCase):
    def setUp(self):
        torch.manual_seed(1733)

    def test_grid_round_trip_including_single_cell_and_full_width(self):
        q = d.QUANTA
        boxes = torch.tensor([(a, b, q - b, q - a) for a in range(q) for b in range(a + 1, q + 1)])
        z = flow.geometry(boxes)
        torch.testing.assert_close(flow.bounds(z), boxes.float() / q, rtol=0, atol=1e-6)
        self.assertTrue(torch.equal(flow.project(z), boxes))
        # Quantization must produce a nonempty box even far outside the canvas.
        extreme = torch.tensor([[-10, 10, -100, 100], [10, -10, 100, -100]], dtype=torch.float)
        self.assertEqual(flow.project(extreme).tolist(), [[0, 1, q - 1, q], [q - 1, q, 0, 1]])

    def test_stationary_unlocked_boxes_on_canvas_edges_retain_integer_coordinates(self):
        q = d.QUANTA
        edge = torch.tensor([[0, i, q - i, q] for i in range(1, q + 1)])
        boxes = torch.stack((edge, edge.roll(2, -1)))
        tags = torch.ones(2, q, dtype=torch.long)
        flags = torch.zeros(2, len(d.CONTROL))
        result, _ = flow.generate(
            lambda z, *_: torch.zeros_like(z), tags, flags, ~tags.bool(), None, 2, flow.geometry(boxes)
        )
        self.assertTrue(torch.equal(result[..., 1:], boxes))

    def test_rank_coupling_never_exchanges_roles_locked_items_or_screens(self):
        tags = torch.tensor([[1, 2, 1, 1, 0, 2, 1]]).expand(2, -1)
        fixed = torch.tensor([[False, False, True, False, False, False, True]]).expand_as(tags)
        noise = torch.randn(2, tags.size(1), 4)
        noise[0, :, 1] = torch.tensor([0.1, 0.7, 0.3, 0.5, 0.0, 0.6, 0.2])
        target = noise.clone()
        target[0, :, 1].neg_()
        out = flow.coupled(noise, target, tags, fixed)
        torch.testing.assert_close(out[0], noise[0, [3, 5, 6, 0, 4, 1, 2]])
        torch.testing.assert_close(out[1], noise[1])

    def test_motion_equivariant_under_permutation_and_ignores_padded_keys(self):
        net = flow.Motion(width=64, layers=2).eval()
        # Exercise the conditioning path, whose affine maps start at zero.
        for block in net.core:
            block.affine.weight.normal_(std=0.1)
        z = torch.randn(1, 5, 4)
        tags = torch.tensor([[1, 5, 1, 7, 0]])
        flags = torch.ones(1, len(d.CONTROL))
        t = torch.tensor([[0.3]])
        fixed = torch.tensor([[True, False, False, True, False]])
        expected = net(z, tags, flags, t, fixed)
        for order in ([3, 0, 2, 1], [4, 2, 1, 0, 3]):
            actual = net(z[:, order], tags[:, order], flags, t, fixed[:, order])
            torch.testing.assert_close(actual, expected[:, order], atol=3e-6, rtol=1e-5)
        self.assertFalse(torch.allclose(expected, net(z, tags, flags * 0, t, fixed)))

    def test_relations_respect_seams_intentional_overlays_and_masks(self):
        data = torch.tensor(
            [
                [[0.1, 0.3, 0.2, 0.4], [0.4, 0.6, 0.2, 0.4]],  # aligned with a gap
                [[0.1, 0.3, 0.2, 0.4], [0.3, 0.6, 0.2, 0.4]],  # touching
                [[0.1, 0.7, 0.1, 0.8], [0.2, 0.3, 0.3, 0.4]],  # overlay
                [[0.1, 0.3, 0.2, 0.4], [0.4, 0.6, 0.2, 0.4]],
            ]
        )
        valid = torch.tensor([[True, True]] * 3 + [[True, False]])
        moved = data.clone()
        moved[0, 1] = torch.tensor([0.26, 0.46, 0.23, 0.43])
        moved[1, 1, 0] -= 0.02
        moved[2, 1] = torch.tensor([0.15, 0.46, 0.26, 0.43])
        moved[3, 0, 0] = -0.05
        moved[3, 1] = torch.tensor([-2.0, 0.5, -0.1, 0.3])
        a, b, c = flow.relations(data, moved, valid)
        torch.testing.assert_close(a, torch.tensor([0.04, 0.0, 0.0, 0.0]))
        torch.testing.assert_close(b, torch.tensor([0.04 + 0.022, 0.02, 0.0, 0.0]))
        torch.testing.assert_close(c, torch.tensor([0.0, 0.0, 0.0, 0.05]))

    def test_loss_keeps_one_target_and_excludes_locked_and_padded_errors(self):
        rows, flags, _, _ = flow.prepare(synthetic(1, 4), 0, "cpu")
        rows = rows[:, :5]
        expected = flow.geometry(rows[:, 0, 1:]).square().mean(-1)

        def estimate(z, tags, conditions, time, fixed):
            self.assertTrue(torch.equal(fixed, (tags > 0) & (torch.arange(5) > 0)))
            torch.testing.assert_close(z[fixed], flow.geometry(rows[..., 1:])[fixed])
            # Only unobserved targets should contribute to the objective.
            return ((tags == 0) | fixed)[..., None].expand_as(z).float() * 100

        # Every role is offered for locking. Tied random ranks leave item 0 free.
        with (
            patch.object(torch, "rand", return_value=torch.full((2, 1), 0.8)),
            patch.object(torch, "rand_like", side_effect=torch.zeros_like),
            patch.object(torch, "randn_like", side_effect=torch.zeros_like),
        ):
            for method in flow.LAYERS:
                actual = flow.learn(estimate, rows, flags, method, validation=True)
                torch.testing.assert_close(actual, expected)

    def test_structural_gradients_and_validation_rng_isolation(self):
        data = flow.prepare(synthetic(3, 6, 8), 0, "cpu")
        rows, flags = data[:2]
        net = flow.Motion(width=32, layers=1)
        with torch.enable_grad():
            flow.learn(net, rows[:, :8], flags, "structural").mean().backward()
        grads = [p.grad for p in net.parameters()]
        self.assertTrue(all(g is not None and torch.isfinite(g).all() for g in grads))
        self.assertGreater(net.box.weight.grad.norm().item(), 0)
        before = torch.random.get_rng_state()
        first = flow.outcomes(net.eval(), data, "structural", torch.device("cpu"))
        self.assertTrue(torch.equal(before, torch.random.get_rng_state()))
        torch.rand(31)
        self.assertEqual(first, flow.outcomes(net, data, "structural", torch.device("cpu")))

    def test_midpoint_solver_locks_every_stage_and_counts_only_unlocked_roles(self):
        tags = torch.tensor([[1, 2, 1, 0], [3, 1, 0, 0]])
        fixed = torch.tensor([[True, False, False, False], [True, True, False, False]])
        flags = torch.zeros(2, len(d.CONTROL))
        boxes = torch.tensor([[[0, 1, 0, 48], [7, 10, 3, 6], [46, 47, 2, 4], [46, 47, 2, 4]]]).repeat(
            2, 1, 1
        )
        initial = flow.geometry(boxes)
        initial[fixed] = 7
        times = []

        def drift(z, roles, actions, t, pins):
            torch.testing.assert_close(z[pins], flow.geometry(boxes[pins]))
            times.append(t[0, 0].item())
            velocity = torch.zeros_like(z)
            velocity[..., 0] = t * (2 * 3.5 * 3 / d.QUANTA)  # integrated displacement is three cells
            return velocity

        result, outside = flow.generate(drift, tags, flags, fixed, boxes, 2, initial)
        self.assertEqual(times, [0.0, 0.25, 0.5, 0.75])
        self.assertTrue(torch.equal(result[..., 0], tags))
        self.assertTrue(torch.equal(result[..., 1:][fixed], boxes[fixed]))
        self.assertEqual(result[0, 1:3, 1:].tolist(), [[10, 13, 3, 6], [47, 48, 2, 4]])
        torch.testing.assert_close(outside, torch.tensor([0.5, 0.0]))

    def test_generate_rejects_unobserved_pins_and_nonfinite_motion(self):
        tags = torch.ones(1, 2, dtype=torch.long)
        flags = torch.zeros(1, len(d.CONTROL))
        with self.assertRaisesRegex(ValueError, "observed"):
            flow.generate(None, tags, flags, tags.bool(), None, 1)
        with self.assertRaisesRegex(ValueError, "Diverging"):
            flow.generate(lambda z, *_: z * torch.nan, tags, flags, ~tags.bool(), None, 1)

    def test_prepare_cannot_silently_drop_long_sequences(self):
        data = synthetic(96, 97)
        with self.assertRaisesRegex(ValueError, "exclusions"):
            flow.prepare(data, 0, "cpu")
        data[3][1] = 1
        rows, _, sizes, ids = flow.prepare(data, 0, "cpu")
        self.assertEqual((sizes.tolist(), ids.tolist()), ([96], [0]))
        np.testing.assert_array_equal(rows[0].numpy(), data[0][:96])

    def test_unpinned_audit_uses_inventory_without_reference_coordinates(self):
        raw = synthetic(3, 8)
        altered = synthetic(3, 8)
        altered[0][altered[0][:, 0] != 0, 1:] += 4
        ids = np.array([1, 0])
        net = flow.Motion(width=32, layers=1).eval()

        def sample(data, fraction):
            with patch.object(flow.inv, "check_stop"):
                return audit.sample(net, torch.device("cpu"), data, ids, 2, fraction, 0)

        plain, outside, n = sample(raw, 0.0)
        other, other_outside, m = sample(altered, 0.0)
        self.assertEqual((n, m), (0, 0))
        np.testing.assert_array_equal(outside, other_outside)
        pinned, _, count = sample(raw, 0.25)
        self.assertEqual(count, 3)
        for a, b, c, truth, k in zip(plain, other, pinned, audit.ref_boxes(raw, ids), (2, 1)):
            np.testing.assert_array_equal(a, b)
            self.assertCountEqual(a[:, 0], truth[:, 0])
            self.assertCountEqual(c[:, 0], truth[:, 0])
            self.assertTrue(set(map(tuple, c[:k])) <= set(map(tuple, truth)))

    def test_iou_matching_uses_global_optimum_within_roles(self):
        a = [[1, 0, 5, 0, 1], [1, 3, 8, 0, 1]]
        b = [[1, 1, 6, 0, 1], [1, 0, 3, 0, 1]]
        # Greedy chooses 4/6 then 0. Maximum matching chooses 3/5 and 3/7.
        self.assertAlmostEqual(audit.matches(a, b), (3 / 5 + 3 / 7) / 2)
        self.assertAlmostEqual(audit.matches(b[::-1], a), (3 / 5 + 3 / 7) / 2)
        a[1][0] = 2
        with self.assertRaisesRegex(ValueError, "inventory"):
            audit.matches(a, b)
        b[1][0] = 2
        self.assertAlmostEqual(audit.matches(a, b), (4 / 6 + 0) / 2)

    def test_first_draw_is_not_a_diversity_measurement(self):
        metrics = np.zeros((2, 3, 5))
        metrics[:, 0, 3] = 0.9
        metrics[:, :, 4] = [[0, 0.1, 0.3], [0, 0.7, 0.9]]
        stats = audit.summarize(metrics)
        self.assertEqual(stats["similar"], 0.5)
        self.assertEqual(stats["match"], 0.3)


if __name__ == "__main__":
    unittest.main(verbosity=2)
