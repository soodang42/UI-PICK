"""Standalone synthetic CPU checks: python -B -m training.test_role_pairs.

Ordinary discovery imports only the standard library. Nothing here requires a
dataset, persisted features, model weights, images on disk or a network.
"""
from hashlib import sha256
from io import BytesIO
import json
import os
from pathlib import Path
import sys
from types import SimpleNamespace
import unittest
from unittest.mock import patch


def setUpModule():
    global np, torch, layers, pair, model, fit
    if __name__ != "__main__":
        raise unittest.SkipTest("Run separately with python -B -m training.test_role_pairs")
    deps = Path(__file__).resolve().parents[1] / ".local" / "torch-deps"
    if not (deps / "torch").is_dir():
        raise unittest.SkipTest("Dedicated PyTorch environment unavailable")
    for key in ("OMP_NUM_THREADS", "OMP_THREAD_LIMIT", "MKL_NUM_THREADS",
                "OPENBLAS_NUM_THREADS", "BLIS_NUM_THREADS", "NUMEXPR_NUM_THREADS"):
        os.environ[key] = "1"
    os.environ.update(CUDA_VISIBLE_DEVICES="", HF_HUB_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1")
    sys.path.insert(0, str(deps))
    import numpy as np
    import torch
    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.set_grad_enabled(False)
    # Only replace outside infrastructure. The four experiment modules are real.
    sys.modules.update({
        "training.role_stimuli": SimpleNamespace(
            np=np, sha256=sha256, json=json, FOLDER=Path("synthetic"), Image=None, BytesIO=BytesIO),
        "training.sequence_model": SimpleNamespace(torch=torch, nn=torch.nn),
        "training.sequence_fit": SimpleNamespace(np=np, select_device=lambda: "cpu"),
    })
    from training import role_layers as layers, role_pairs as pair
    from training import role_net as model, role_fit as fit


def synthetic(screens=2):
    rows, ids = [], []
    for screen in range(screens):
        for j, role in enumerate((1, 6, 1, 2, 4, 7, 13, 4)):
            variant = (j + screen) % 2
            top = .01 + .12 * j
            box = [.10, .60, top, top + .08]
            surface = [.91, .02, -.02]
            ink = [.22, .06 if variant else -.06, .01]
            strokes = np.log([.093 if variant else .06, .004, .24, .09])
            rows.append([*box, *surface, *ink, *strokes])
            ids.append((screen, screen // 2, role))
    values, loc = np.asarray(rows, dtype=np.float32), np.asarray(ids)
    return values, loc, pair.contexts(values, loc), pair.contexts(values, loc, True)


class RolePairs(unittest.TestCase):
    def setUp(self):
        torch.manual_seed(69023)

    def test_surface_ink_halo_and_blank_patch(self):
        rgb = np.full((80, 80, 3), 110, dtype=np.uint8)
        rgb[20:60, 20:60] = 255
        rgb[30:50, 35:45] = 0
        f = layers.features(rgb, (1, 250, 750, 250, 750))
        self.assertEqual(len(f), len(layers.SHAPE))
        np.testing.assert_allclose(f[:6], [1, 0, 0, 0, 0, 0], atol=2e-6)
        np.testing.assert_allclose(f[6:9], layers.lab(np.array([110]*3, np.uint8)), atol=1e-6)
        np.testing.assert_allclose(f[[10, 11, 13, 14, 15, 16]], [.125, .875, .25, .5, 0, 0])
        blank = layers.features(np.zeros_like(rgb), (1, 0, 1000, 0, 1000))
        self.assertTrue(np.isfinite(blank).all())
        self.assertEqual(blank[10], 0)
        np.testing.assert_array_equal(blank[:3], blank[3:6])
        with self.assertRaises(ValueError):
            layers.features(rgb, (1, 780, 200, 0, 100))

    def test_context_is_local_excludes_overlap_and_removes_label_family(self):
        values, loc, _, _ = synthetic()
        values[3, :4] = values[0, :4]
        normal, off = (pair.contexts(values, loc, flag) for flag in (False, True))
        self.assertIn(1, normal[0])
        self.assertNotIn(3, normal[0])
        for i, row in enumerate(normal):
            valid = row[row >= 0]
            self.assertNotIn(i, valid)
            self.assertTrue((loc[valid, 0] == loc[i, 0]).all())
            self.assertTrue((pair.overlaps(values[valid, :4], values[i, :4]) < .15).all())
            other = loc[off[i][off[i] >= 0], 2]
            self.assertNotIn(loc[i, 2], other)
            if loc[i, 2] in (1, 6):
                self.assertFalse(np.isin(other, (1, 6)).any())

    def test_shared_pixels_cannot_reveal_hidden_ink(self):
        data, labels, *_ = synthetic()
        data[:4, :4] = [[.0, .50, .0, .1], [.45, .95, .0, .1],
                        [.5, .801, .0, .1], [.801, .92, .0, .1]]
        labels[:4, 2] = [1, 4, 9, 2]
        for off in (False, True):
            ctx = pair.contexts(data, labels, off)
            self.assertNotIn(1, ctx[0])  # ten percent overlap
            self.assertIn(2, ctx[0])    # exact pixel boundary
            self.assertNotIn(3, ctx[2]) # rounding to the 720 grid

    def test_split_overlap_stops_before_fitting(self):
        first = synthetic()
        second = synthetic()
        second[1][:, 0] += 1000  # distinct screen ids, shared grouping id
        with patch.object(pair, "data", side_effect=[first, second]), patch.object(fit, "train") as train:
            with self.assertRaisesRegex(ValueError, "Overlapping groups"):
                fit.run(SimpleNamespace(limit=2))
            train.assert_not_called()

    def test_draw_distinct_pairs_same_resampling_block_and_reproducible(self):
        data = synthetic(80)
        values, loc = data[:2]
        blocks = np.array([pair.cohort(g + 192977) % 10 for g in loc[:, 1]])
        for task in ("ink", "letter"):
            for mode in (("standard", "off", "within", "hard") if task == "ink"
                         else ("standard", "off", "within")):
                with self.subTest(task=task, mode=mode):
                    rows = model.draw(data, task, 275, 4, mode)
                    self.assertGreater(len(rows), 0)
                    np.testing.assert_array_equal(rows, model.draw(data, task, 275, 4, mode))
                    self.assertEqual(len(np.unique(np.sort(rows[:, :2], axis=1), axis=0)), len(rows))
                    a, b, block = rows.T
                    self.assertTrue((a != b).all())
                    np.testing.assert_array_equal(block, blocks[a])
                    np.testing.assert_array_equal(block, blocks[b])
                    if mode == "within":
                        np.testing.assert_array_equal(loc[a, 0], loc[b, 0])
                    else:
                        self.assertTrue((loc[a, 1] != loc[b, 1]).all())
                        np.testing.assert_array_equal(loc[a, 2], loc[b, 2])
                    if mode == "hard":
                        self.assertTrue((np.linalg.norm(values[a, 8:10]-values[b, 8:10], axis=1) >= .04).all())
                    if task == "letter":
                        self.assertTrue(np.isin(loc[np.r_[a, b], 2], [1, 4, 6, 7]).all())

    def test_task_features_cannot_restore_withheld_attribute_from_other_task(self):
        values = synthetic()[0]
        for task, omit, width in (("ink", pair.STROKES, 12), ("letter", pair.INK, 13)):
            altered = values.copy()
            altered[:, omit] = 42.
            baseline = model.normalize(values, task)
            self.assertEqual(baseline.shape, (len(values), width))
            np.testing.assert_array_equal(baseline, model.normalize(altered, task))
            np.testing.assert_array_equal(baseline[:1], model.normalize(values[:1], task))

    def test_exchange_only_moves_target_and_masks_partner(self):
        indices = torch.tensor([[0, 1], [2, 11]])
        for task in ("ink", "letter"):
            cache = model.table(synthetic(), task, "cpu")
            data, _, neighbors = cache
            x, _, _, _, keep = model.exchange(cache, indices)
            torch.testing.assert_close(x[:, :, 0], data[indices])
            torch.testing.assert_close(x[:, :, 1, :9], data[indices][:, :, :9])
            torch.testing.assert_close(x[:, :, 1, 9:], data[indices.flip(1)][:, :, 9:])
            for i, (a, b) in enumerate(indices.tolist()):
                for j, endpoint in enumerate((a, b)):
                    remaining = neighbors[endpoint][keep[i, j]]
                    self.assertNotIn(a, remaining)
                    self.assertNotIn(b, remaining)
                    self.assertNotIn(len(data) - 1, remaining)
                    self.assertEqual(len(remaining), 6 if i == 0 else 7)

    def test_partner_padding_and_order_never_reveal_assignment(self):
        endpoints = torch.tensor([[0, 1], [10, 19]])
        for task in ("ink", "letter"):
            cache = model.table(synthetic(3), task, "cpu")
            x, who, y, roles, keep = model.exchange(cache, endpoints)
            # Swap the target measurements at source, leaving context metadata
            # alone. A leaked partner would become evidence for the other side.
            shifted = cache[0].clone()
            shifted[endpoints[:, 0], 9:] = cache[0][endpoints[:, 1], 9:]
            shifted[endpoints[:, 1], 9:] = cache[0][endpoints[:, 0], 9:]
            alternative = (shifted, *cache[1:])
            for arch in model.ARCHS:
                with self.subTest(task=task, arch=arch):
                    net = model.Assignment(task, arch, width=16).eval()
                    scores = net(x, who, y, roles, keep)
                    masked = net(x, who, y.masked_fill(~keep[..., None], 9),
                                 roles.masked_fill(~keep, 13), keep)
                    torch.testing.assert_close(scores, masked)
                    reordered = net(x, who, y.flip(2), roles.flip(2), keep.flip(2))
                    torch.testing.assert_close(scores, reordered)
                    original, delta = model.comparison(net, cache, endpoints)
                    reverse, other = model.comparison(net, cache, endpoints.flip(1))
                    torch.testing.assert_close(original, reverse)
                    torch.testing.assert_close(delta, other.flip(1))
                    torch.testing.assert_close(original, -model.comparison(net, alternative, endpoints)[0])
            torch.testing.assert_close(model.familiar(cache, endpoints), -model.familiar(alternative, endpoints))

    def test_exact_ties_and_equal_treatments_have_no_preferred_assignment(self):
        entries = torch.tensor([[0, 2]])
        for task in ("ink", "letter"):
            cache = model.table(synthetic(), task, "cpu")
            for arch in model.ARCHS:
                net = model.Assignment(task, arch, width=16).eval()
                z, delta = model.comparison(net, cache, entries)
                torch.testing.assert_close(delta, torch.zeros_like(delta))
                self.assertEqual(model.measures(z.numpy()), [.5, round(np.log(2), 6)])
            self.assertEqual(model.familiar(cache, entries).item(), 0.)
        scores = np.array([0., 1.e-8, -.5, 1.])
        np.testing.assert_array_equal(model.hits(scores), [.5, .5, 0., 1.])


if __name__ == "__main__":
    unittest.main(verbosity=2)
