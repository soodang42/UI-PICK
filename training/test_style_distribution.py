"""Standalone CPU tests for hidden component style prediction.

Run with python -B -m training.test_style_distribution. The suite uses synthetic
boxes and measurements, with no checkpoints, image files, or online resources.
"""

from hashlib import sha256
from io import BytesIO
import json
import math
import os
from pathlib import Path
import sys
from types import SimpleNamespace
import unittest
from unittest.mock import patch


def setUpModule():
    global np, torch, pair, model, fit
    if __name__ != "__main__":
        raise unittest.SkipTest("Run separately with python -B -m training.test_style_distribution")
    deps = Path(__file__).resolve().parents[1] / ".local" / "torch-deps"
    if not (deps / "torch").is_dir():
        raise unittest.SkipTest("Dedicated PyTorch environment unavailable")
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
    sys.path.insert(0, str(deps))
    import numpy as np
    import torch

    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    # Keep the actual context builder, split checks, networks, losses and evaluator.
    sys.modules.update(
        {
            "training.role_stimuli": SimpleNamespace(
                np=np, sha256=sha256, json=json, FOLDER=Path("synthetic"), Image=None, BytesIO=BytesIO
            ),
            "training.sequence_model": SimpleNamespace(torch=torch, nn=torch.nn),
            "training.sequence_fit": SimpleNamespace(np=np),
        }
    )
    from training import role_pairs as pair, style_distribution as model, style_fit as fit


def items(change=None):
    rows, ids = [], []
    for screen, roles in enumerate(((1, 6, 1, 4, 7, 13), (4, 7, 2), (1,))):
        for j, role in enumerate(roles):
            top = 0.03 + 0.15 * j
            box = [0.08, 0.56 + 0.02 * j, top, top + 0.10]
            surface = [0.90 - 0.03 * j, 0.02, -0.04]
            ink = [0.20 + 0.01 * screen, 0.10 if role in (1, 6) else 0.01, -0.03]
            strokes = np.log([0.06, 0.004, 0.26, 0.075])
            rows.append([*box, *surface, *ink, *strokes])
            ids.append([screen, screen // 2, role])
    d, labels = np.asarray(rows, dtype=np.float32), np.asarray(ids)
    if change:
        change(d, labels)
    arrays = (d, labels, pair.contexts(d, labels), pair.contexts(d, labels, True))
    return model.Items(arrays, "cpu")


class StyleDistribution(unittest.TestCase):
    def setUp(self):
        torch.manual_seed(132)
        self.data = items()

    def test_hidden_target_never_reaches_query_or_context(self):
        for mode in model.SETTINGS:
            with self.subTest(mode=mode):

                def alter(d, _):
                    d[0, 4 if mode == "all" else 7 :] += 0.34

                x, gold, full, _, neighbors = self.data.batch([0], mode)
                changed, other, *_ = items(alter).batch([0], mode)
                self.assertNotIn(0, neighbors[0].tolist())
                self.assertFalse(torch.equal(gold, other))
                torch.testing.assert_close(x, changed, rtol=0, atol=0)
                self.assertEqual(bool(full.item()), mode == "all")
                self.assertEqual(x[0][0, 9].item(), float(full.item()))
                expected = torch.zeros_like(gold[:, :3]) if full.item() else gold[:, :3]
                torch.testing.assert_close(x[0][:, 6:9], expected)
                self.assertEqual(x[0].shape, (1, 10))
                torch.testing.assert_close(x[0][:, :6], self.data.x[[0], :6])

    def test_different_masks_entire_label_family_without_masking_unrelated_controls(self):
        def alter(d, _):
            d[1:3, 4:] += 0.25
            d[6:, 4:] -= 0.5  # other screens

        changed = items(alter)
        x = self.data.batch([0], "different")[0]
        torch.testing.assert_close(x, changed.batch([0], "different")[0])
        self.assertEqual(sorted(x[3][0][x[3][0] > 0].tolist()), [4, 7, 13])
        before = self.data.batch([0], "foreground")[0][2]
        after = changed.batch([0], "foreground")[0][2]
        self.assertFalse(torch.equal(before, after))
        # The singleton can be used in training but not for evaluating context.
        np.testing.assert_array_equal(self.data.pool, np.arange(9))
        with self.assertRaises(ValueError):
            self.data.batch([0], "unsupported")

    def test_mixed_dropout_has_no_self_or_cross_screen_neighbor(self):
        idx = np.tile(np.arange(self.data.n), 48)
        inputs, y, full, w, neighbors = self.data.batch(idx)
        query, _, context, roles = inputs
        self.assertTrue(full.any() and (~full).any())
        self.assertTrue((query[full, 6:9] == 0).all())
        torch.testing.assert_close(query[~full, 6:9], y[~full, :3])
        self.assertTrue((roles == 0).equal(neighbors == self.data.n))
        self.assertTrue((context[roles == 0] == 0).all())
        src, slot = np.nonzero(roles.numpy())
        other = neighbors[src, slot].numpy()
        self.assertTrue((idx[src] != other).all())
        loc = self.data.which
        np.testing.assert_array_equal(loc[idx[src], 0], loc[other, 0])
        np.testing.assert_allclose(w.numpy(), 1 / np.sqrt(np.array([6, 3, 1])[loc[idx, 0]]))

    def test_order_independent_masked_context_and_finite_gradients(self):
        inputs, target, full, weights, _ = self.data.batch([0, 4, 6, 9], "all")
        x, who, y, role = inputs
        self.assertTrue((role[-1] == 0).all())
        for arch in model.ARCHS:
            with self.subTest(arch=arch):
                net = model.Reconstruct(arch, width=16, count=3)
                observed = y.clone().requires_grad_()
                params = net(x, who, observed, role)
                modes, centers, spreads = params
                self.assertEqual(centers.shape, (4, 3, 10))
                self.assertTrue((spreads >= torch.tensor(model.FLOOR)).all())
                torch.testing.assert_close(modes.exp().sum(1), torch.ones(4))
                masked = y.masked_fill((role == 0).unsqueeze(-1), 9.0)
                torch.testing.assert_close(params, net(x, who, masked.flip(1), role.flip(1)))
                # Batching a neighbor as a second query must not influence the first.
                torch.testing.assert_close(
                    tuple(p[:1] for p in params), net(x[:1], who[:1], y[:1], role[:1])
                )
                model.objective(params, target, full, weights).backward()
                for p in net.parameters():
                    self.assertTrue(torch.isfinite(p.grad).all())
                if arch == "target":
                    self.assertIsNone(observed.grad)
                else:
                    self.assertTrue((observed.grad[role == 0] == 0).all())
                    self.assertTrue((observed.grad[role != 0] != 0).any())

    def test_known_background_is_not_a_training_target(self):
        # Verify marginalization of the three known dimensions independently
        # of the model's log-space implementation and expected-value penalty.
        logp = torch.tensor([[0.2, 0.8], [0.7, 0.3]]).log()
        centers = torch.randn(2, 2, 10, requires_grad=True)
        scales = (0.7 + torch.rand_like(centers)).requires_grad_()
        params = logp, centers, scales
        y, full = torch.randn(2, 10), torch.tensor([False, True])
        reference = []
        for i, first in enumerate((3, 0)):
            dist = torch.distributions.Normal(centers[i, :, first:], scales[i, :, first:])
            component = dist.log_prob(y[i, first:]).exp().prod(-1)
            reference.append(-(component @ logp[i].exp()).log() / (10 - first))
        torch.testing.assert_close(model.losses(params, y, full), torch.stack(reference))
        weighted = model.objective(params, y, full, torch.tensor([1.0, 3.0]))
        single = [
            model.objective(
                tuple(v[i : i + 1] for v in params), y[i : i + 1], full[i : i + 1], torch.ones(1)
            )
            for i in range(2)
        ]
        torch.testing.assert_close(weighted, (single[0] + 3 * single[1]) / 4)
        weighted.backward()
        for p in (centers, scales):
            self.assertTrue((p.grad[0, :, :3] == 0).all())
            self.assertTrue((p.grad[1, :, :3].abs().sum() > 0).item())

    def test_quantile_selection_and_return_to_original_units(self):
        labels = torch.tensor([[0.1, 0.2, 0.7]]).repeat(4, 1).log()
        centers = self.data.x[:3, 6:].repeat(4, 1, 1)
        params = labels, centers, torch.ones_like(centers)
        draws = model.sample(params, torch.tensor([0.0, 0.18, 0.33, 1.0]))
        torch.testing.assert_close(draws[:, 3:6], self.data.ink[[0, 1, 2, 2]])
        torch.testing.assert_close(draws[:, 0], torch.tensor([0.90, 0.87, 0.84, 0.84]))
        torch.testing.assert_close(draws[:, 6], torch.full((4,), math.log(0.06)))
        torch.testing.assert_close(model.sample(params), draws[[2, 2, 2, 2]])

    def test_novelty_uses_only_visible_neighbors_and_summary_weights_screens_equally(self):
        net = model.Reconstruct("target", width=16, count=2)
        regular = model.metrics(net, self.data, "foreground")
        hidden = model.metrics(net, self.data, "different")
        # First three controls reuse the same ink only within their own family.
        np.testing.assert_array_equal(regular[:, 4], np.zeros(9))
        np.testing.assert_array_equal(hidden[:, 4], [1, 1, 1, 0, 0, 0, 0, 0, 0])
        self.assertTrue(np.isfinite(hidden).all())
        hidden[:, 2] = np.arange(9)
        report = fit.summary(hidden, self.data, "different")
        self.assertIsNone(fit.summary(regular, self.data, "foreground")["newInk"])
        self.assertNotIn("field", report)
        self.assertEqual(report["newElements"], 3)
        self.assertEqual(report["newApps"], 1)
        self.assertEqual(report["newInk"], 1.0)
        self.assertEqual(report["ink"], (2.5 + 7.0) / 2)

    def test_same_group_different_screen_id_stops_before_training(self):
        def change(_, ids):
            ids[:, 0] += 101

        args = SimpleNamespace(limit=3, width=16, components=2, epochs=1)
        with (
            patch.object(fit, "folder") as folder,
            patch.object(fit.fit, "source", return_value={}),
            patch.object(model, "Reconstruct") as network,
        ):
            folder.return_value.__truediv__.return_value.exists.return_value = False
            with self.assertRaisesRegex(ValueError, "App overlap"):
                fit.fit_model(self.data, items(change), args, "attend", 42, "cpu")
            network.assert_not_called()


if __name__ == "__main__":
    unittest.main(verbosity=2)
