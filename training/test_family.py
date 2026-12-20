"""Synthetic CPU checks. Run alone with python -B -m training.test_family.

All inputs are invented role codes, boxes and scores. No dataset, saved
weights, visual encoder or generation service is required.
"""

import math
import os
from pathlib import Path
import sys
from types import SimpleNamespace
import unittest
from unittest.mock import patch


def setUpModule():
    global np, torch, net, data
    if __name__ != "__main__":
        raise unittest.SkipTest("Standalone only: python -B -m training.test_family")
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
    sys.modules.update(
        {
            "training.interface_features": SimpleNamespace(),
            "training.visual_encoder": SimpleNamespace(LOCAL=deps, np=np),
            "training.appearance_mobile": SimpleNamespace(METADATA=None),
            "training.night_train": SimpleNamespace(awake=None),
            "training.placement_data": SimpleNamespace(SOURCES={}, DIRECTORY=None),
        }
    )
    from training import family_net as net, family_data as data


def screens():
    # First half and second half have matching app labels in the same order.
    result = torch.zeros(6, 8, 5, dtype=torch.uint8)
    for i, count in enumerate((3, 5, 6, 4, 3, 5)):
        for j in range(count):
            x, y = 2 * i + j, 4 * j + i
            result[i, j] = torch.tensor([1 + (i + j) % 5, x, x + 5, y, y + j + 2])
    return result


class FamilyEncoder(unittest.TestCase):
    def setUp(self):
        torch.manual_seed(732)

    def test_permutation_padding_and_unit_length(self):
        x = screens()
        order = [7, 4, 1, 6, 2, 0, 5, 3]
        shuffled = x[:, order].clone()
        shuffled[:, :, 1:][shuffled[:, :, 0] == 0] = 47
        for arch in net.ARCHS:
            with self.subTest(arch=arch):
                model = net.Look(arch, width=32, layers=1).eval()
                expected = model(x)
                self.assertEqual(expected.shape, (len(x), net.DIM))
                torch.testing.assert_close(expected.norm(dim=1), torch.ones(len(x)))
                torch.testing.assert_close(model(shuffled), expected, atol=2e-6, rtol=1e-5)
                for item, reference in zip(x, expected):
                    compact = item[item[:, 0] > 0]
                    torch.testing.assert_close(model(compact[None])[0], reference, atol=2e-6, rtol=1e-5)

    def test_role_count_baseline_ignores_geometry_but_other_encoders_use_it(self):
        x = screens()
        shifted = x.clone()
        shifted[:, 0, 1:3] += 18
        for arch in net.ARCHS:
            model = net.Look(arch, width=32, layers=1).eval()
            self.assertEqual(torch.allclose(model(x), model(shifted)), arch == "bag", arch)
            changed = x.clone()
            changed[:, 0, 0] = 9
            self.assertFalse(torch.allclose(model(x), model(changed)), arch)

    def test_batched_features_preserve_order_across_short_last_batch(self):
        model = net.Look("set", width=32, layers=1)
        x = screens().repeat(43, 1, 1)  # 256 + 2, with a shorter maximum length in the last batch
        actual = net.features(model, x)
        self.assertFalse(model.training)
        expected = model(screens()).repeat(43, 1).numpy()
        np.testing.assert_allclose(actual, expected, atol=2e-6, rtol=1e-5)

    def test_augmentation_keeps_a_real_element_even_when_every_draw_is_below_cutoff(self):
        model = net.Look("mixed", width=32, layers=1).eval()
        x = screens()[:2]
        # All draws are below the retention threshold. The largest draws are
        # padding and the highest valid scores belong to different elements.
        draws = torch.full((2, 8), 0.12)
        draws[x[:, :, 0] != 0] = 0.01
        draws[0, 2] = draws[1, 3] = 0.10
        with (
            patch.object(torch, "rand_like", return_value=draws),
            patch.object(torch, "randn_like", side_effect=torch.zeros_like),
        ):
            actual = model(x, True)
        expected = model(x[[0, 1], [2, 3]][:, None])
        torch.testing.assert_close(actual, expected, atol=2e-6, rtol=1e-5)

    def test_contrast_symmetric_and_gradient_pushes_positive_pairs_together(self):
        with torch.enable_grad():
            a = torch.eye(3, requires_grad=True)
            b = torch.eye(3, requires_grad=True)
            loss = net.contrast(a, b, temperature=0.5)
            loss.backward()
        self.assertAlmostEqual(loss.item(), math.log1p(2 * math.exp(-2)), places=6)
        for gradient in (a.grad, b.grad):
            self.assertTrue(torch.isfinite(gradient).all())
            self.assertTrue((gradient.diagonal() < 0).all())
            self.assertTrue((gradient[~torch.eye(3, dtype=torch.bool)] > 0).all())
        self.assertGreater(net.contrast(a, b.roll(1, 0), 0.5).item(), loss.item())
        u, v = torch.randn(5, 7), torch.randn(5, 7)
        p = [1, 4, 3, 0, 2]
        torch.testing.assert_close(net.contrast(u, v), net.contrast(v[p], u[p]))

    def test_training_backpropagates_through_every_encoder(self):
        for arch in net.ARCHS:
            with self.subTest(arch=arch), torch.enable_grad():
                model = net.Look(arch, width=32, layers=1).train()
                loss = net.criterion(model, screens())
                self.assertTrue(torch.isfinite(loss))
                loss.backward()
                grads = [p.grad for p in model.parameters() if p.requires_grad]
                self.assertTrue(all(g is not None and torch.isfinite(g).all() for g in grads))
                self.assertGreater(sum(g.square().sum().item() for g in grads), 0)
                if arch != "bag":
                    self.assertGreater(model.box[0].weight.grad.norm().item(), 0)
                    self.assertGreater(model.kind.weight.grad.norm().item(), 0)
                    self.assertEqual(model.kind.weight.grad[0].norm().item(), 0)


class FamilyEvaluation(unittest.TestCase):
    def test_all_ties_split_top_and_ap_without_self_votes(self):
        labels = np.array([807, 2, 807, 2, 807])
        features = np.ones((5, 1))
        # Two screens for app 2 and three for app 807, each with four competitors.
        expected = [[0.25, 0.25, 0.5], [0.5, 0.5, 0.5]]
        np.testing.assert_allclose(net.score(features, labels), expected)

    def test_no_negative_package_is_rejected(self):
        with self.assertRaisesRegex(ValueError, "independent apps"):
            net.score(np.eye(2), np.array([25, 25]))

    def test_partial_tie_scores_include_every_item_at_the_threshold(self):
        # App 7 has a pair tied for first across apps, then a lower positive.
        # For the first two queries top=1/2, AP=(1/2+2/5)/2, rank=2/3.
        # The third query has two negatives on top and one in the lower tie.
        labels = np.array([7, 7, 7, 21, 21, 21])
        features = np.eye(2)[[0, 0, 1, 0, 1, 1]]
        expected = [(0.5 + 0.5 + 0) / 3, (0.45 + 0.45 + 0.4) / 3, (2 / 3 + 2 / 3 + 1 / 6) / 3]
        np.testing.assert_allclose(net.score(features, labels), [expected, expected])
        order = [4, 0, 5, 3, 1, 2]
        np.testing.assert_allclose(net.score(features[order], labels[order]), [expected, expected])

    def test_no_tie_and_no_self_hits_across_query_chunks(self):
        labels = np.tile(np.arange(103), 2)
        z = np.eye(103)[labels]
        np.testing.assert_allclose(net.score(z, labels), np.ones((103, 3)))
        # For both queries of app 1 the nearest neighbour belongs to app 2
        # and the partner ranks third. The app 2 screens rank each other first.
        theta = np.array([0.0, 0.3, 0.1, 0.18])
        z = np.column_stack([np.cos(theta), np.sin(theta)])
        actual = net.score(z, np.array([1, 1, 2, 2]))
        np.testing.assert_allclose(actual, [[0, 1 / 3, 0], [1, 1, 1]])

    def test_query_without_positive_partner_is_rejected(self):
        with self.assertRaisesRegex(ValueError, "partner"):
            net.score(np.eye(3), np.array([7, 7, 8]))

    def test_seeded_sampling_uses_two_distinct_screens_per_app_per_visit(self):
        # Upstream filtering has already removed singleton labels.
        labels = np.array([10, 9, 4, 10, 31, 9, 58, 31, 4, 58, 9, 9, 4])
        draws = list(data.batches(labels, 709, 3))
        self.assertEqual([q.shape for q in draws], [(2, 3), (2, 2)] * 2)
        for pair, other in zip(draws, data.batches(labels, 709, 3), strict=True):
            np.testing.assert_array_equal(pair, other)
            a, b = pair
            self.assertTrue((a != b).all())
            np.testing.assert_array_equal(labels[a], labels[b])
            self.assertEqual(len(np.unique(labels[a])), len(a))
        for visit in (draws[:2], draws[2:]):
            seen = labels[np.concatenate(visit, axis=1)[0]]
            np.testing.assert_array_equal(np.sort(seen), np.unique(labels))

    def test_last_single_pair_is_not_a_contrastive_batch(self):
        labels = np.repeat([4, 8, 15, 16, 23, 42, 79], 2)
        batches = list(data.batches(labels, 197, 3))
        self.assertEqual([q.shape for q in batches], [(2, 3)] * 4)


if __name__ == "__main__":
    unittest.main(verbosity=2)
