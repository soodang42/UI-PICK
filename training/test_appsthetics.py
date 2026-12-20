"""Synthetic CPU checks. Run with python -B -m training.test_appsthetics.

No source archive, encoder weights, real ratings, checkpoints or device probes.
"""

import math
import os
from pathlib import Path
import sys
from types import SimpleNamespace
import unittest
from unittest.mock import patch


def setUpModule():
    global torch, np, ds, net, fit, features
    if __name__ != "__main__":
        raise unittest.SkipTest("Run separately with python -B -m training.test_appsthetics")
    deps = Path(__file__).resolve().parents[1] / ".local"
    if not (deps / "torch-deps" / "torch").is_dir():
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
    sys.path[:0] = [str(deps / name) for name in ("torch-deps", "vision-deps")]
    import numpy as np
    import torch
    from PIL import Image

    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    # Exercise the real group builder, spatial extraction, network and fitter.
    sys.modules.update(
        {
            "training.interface_features": SimpleNamespace(
                NORM=(0.5, 0.4, 0.3), SCALE=(0.2, 0.4, 0.6), WEIGHTS="fake", LEXICON="fake"
            ),
            "training.visual_encoder": SimpleNamespace(np=np, LOCAL=Path("synthetic"), Image=Image),
            "training.appearance_mobile": SimpleNamespace(METADATA="fake"),
            "training.night_train": SimpleNamespace(awake=None),
            "training.sequence_fit": SimpleNamespace(torch=torch, SEEDS=(31, 74)),
        }
    )
    from training import appsthetics_data as ds, appsthetics_vectors as features
    from training import appsthetics_net as net, appsthetics_fit as fit


class Evidence(unittest.TestCase):
    def test_prefix_and_independent_visual_edges_close_transitively(self):
        keys = ["a_first", "a_second", "b", "c", "d", "e", "f"]
        vectors = np.eye(7, dtype=np.float32)
        vectors[3] = vectors[2] * 4
        vectors[4] = 0.94 * vectors[2] + math.sqrt(1 - 0.94**2) * vectors[4]
        vectors[5] = 0.94 * vectors[2] + math.sqrt(1 - 0.94**2) * vectors[5]
        thumbs = np.array([0, 60, 62, 120, 131, 190, 255], np.uint8)[:, None, None, None]
        with patch.object(ds, "check_stop"):
            groups = ds.groups(keys, vectors[:, None], thumbs)
        # 0~1 prefix, 1~2 thumbnail, 2~3 cosine, 3~4 combined test.
        self.assertEqual(len(set(groups[:5])), 1)
        self.assertEqual(len(set(groups)), 3)

    def test_quarantine_protects_whole_families_and_excludes_ambiguous_rows(self):
        groups = np.array([0, 0, 1, 1, 2, 2, 3, 4, 5, 6, 7, 8, 9])
        parts = np.array([1, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2])
        folds = ds.blocks(parts, groups)
        self.assertEqual(set(folds[folds >= 0]), set(range(5)))
        self.assertTrue(np.all(folds[[0, 1, 2, 12]] == -1))
        self.assertTrue(np.all(folds[3:12] >= 0))
        for fold in range(5):
            a = groups[folds == fold]
            b = groups[(folds >= 0) & (folds != fold)]
            self.assertFalse(set(a) & set(b))
            self.assertFalse(set(a) & set(groups[parts == 1]))

    def test_reserved_ratings_guard_precedes_any_reads(self):
        with (
            patch.object(ds, "LOCK") as lock,
            patch.object(ds, "digest") as digest,
            patch.object(ds, "release") as release,
            patch.object(ds, "ZipFile") as archive,
        ):
            lock.is_file.return_value = lock.exists.return_value = False
            with self.assertRaises(PermissionError):
                ds.labels(final=True)
            with self.assertRaisesRegex(ValueError, "frozen"):
                fit.setup(held=True)
            digest.assert_not_called()
            release.assert_not_called()
            archive.assert_not_called()

    def test_train_first_order_and_no_eval_targets_in_setup(self):
        parts = np.array([1, 0, 2, 0, 0, 1])
        folds = np.array([-1, 2, -1, -1, 0, -1])
        groups = np.array([90, 10, 11, 90, 30, 40])
        strata = np.array([1, 1, 0, 0, 0, 0])
        with (
            patch.object(ds, "LOCK") as lock,
            patch.object(ds, "release", return_value=(parts, folds, groups, strata)),
            patch.object(ds, "labels", return_value=np.array([0.125, 0.75])) as marks,
            patch.object(net, "design", side_effect=lambda mask: {"globalView": np.flatnonzero(mask)}),
        ):
            lock.exists.return_value = True
            raw, train, labels, group, stratum = fit.setup(held=True)
            marks.assert_called_once_with()
            np.testing.assert_array_equal(raw["globalView"], [1, 4, 0, 5])
            np.testing.assert_array_equal(train, [0.125, 0.75])
            np.testing.assert_array_equal(labels, [2, 0])
            np.testing.assert_array_equal(group, [90, 40])
            np.testing.assert_array_equal(stratum, [1, 0])
            marks.return_value = np.array([0.123, 0.75])
            with self.assertRaisesRegex(ValueError, "Scale"):
                fit.setup()
            groups[1] = 90
            with self.assertRaisesRegex(ValueError, "cross boundary"):
                fit.setup(held=True)

    def test_development_stops_before_fitting_if_a_cluster_crosses_folds(self):
        rows = ({}, np.zeros(3), np.array([0, 1, 2]), np.array([7, 8, 7]), np.array([0, 1, 0]))
        with (
            patch.object(ds, "LOCK") as lock,
            patch.object(fit, "FOLDER"),
            patch.object(fit, "provenance", return_value={}),
            patch.object(fit, "setup", return_value=rows),
            patch.object(fit, "fit") as train,
        ):
            lock.exists.return_value = False
            with self.assertRaisesRegex(ValueError, "Non-independent"):
                fit.development("cpu")
            train.assert_not_called()


class Descriptors(unittest.TestCase):
    def test_spatial_features_remove_cls_and_keep_two_levels_in_patch_order(self):
        images = [ds.Image.new("RGB", (40, 80), color) for color in ("black", "white")]
        middle = torch.arange(2 * 50 * 3).view(2, 50, 3).float()
        last = middle + 500.0

        def vision(pixel_values, output_hidden_states):
            self.assertTrue(output_hidden_states)
            self.assertEqual(pixel_values.shape, (2, 3, 224, 224))
            self.assertEqual(pixel_values.device.type, "cpu")
            torch.testing.assert_close(pixel_values[0, :, 0, 0], torch.tensor([-2.5, -1.0, -0.5]))
            torch.testing.assert_close(pixel_values[1, :, 0, 0], torch.tensor([2.5, 1.5, 7 / 6]))
            return SimpleNamespace(hidden_states=[None] * 6 + [middle], last_hidden_state=last)

        vectors = features.spatial(SimpleNamespace(device="cpu", vision_model=vision), images)
        self.assertEqual(vectors.shape, (2, 49, 6))
        np.testing.assert_array_equal(vectors[:, :, :3], middle[:, 1:])
        np.testing.assert_array_equal(vectors[:, :, 3:], last[:, 1:])

    def test_bad_signature_rejected_without_loading_visual_records(self):
        with (
            patch.object(features, "signature", return_value="other"),
            patch.object(np, "load") as archive,
        ):
            archive.return_value.__enter__.return_value = {"version": np.array("stale")}
            with self.assertRaisesRegex(ValueError, "signature"):
                features.load()

    def test_fold_scaling_and_tensors_only_use_training_and_declared_features(self):
        rng = np.random.default_rng(551)
        rows = dict(
            globalView=rng.normal(size=(7, 6)),
            grid=rng.normal(size=(7, 49, 5)),
            base=rng.normal(size=(7, 1)),
            simple=rng.normal(size=(7, 3)),
        )
        active = np.array([0, 2, 4, 6])
        train = net.tensors(rows, active, "cpu")
        for a in train:
            flat = a[active].flatten(0, -2)
            torch.testing.assert_close(flat.mean(0), torch.zeros(flat.shape[1]))
            torch.testing.assert_close(flat.std(0, correction=0), torch.ones(flat.shape[1]))
        rows["base"][:] = rows["simple"][:] = np.nan
        torch.testing.assert_close(train, net.tensors(rows, active, "cpu"))
        for values in rows.values():
            values[1::2] = 1.0e8
        for before, after in zip(train, net.tensors(rows, active, "cpu")):
            torch.testing.assert_close(before[active], after[active], rtol=0, atol=0)
            self.assertTrue((after[1::2] == 5.0).all())


class Ratings(unittest.TestCase):
    def setUp(self):
        torch.manual_seed(984)

    def test_feature_ablations_and_spatial_order(self):
        summary, grid = torch.randn(5, 6), torch.randn(5, 49, 5)
        for mode in net.MODES:
            with self.subTest(mode=mode), torch.no_grad():
                predictor = net.Appeal(mode, 6, 5, width=16).eval()
                scores = predictor(summary, grid)
                self.assertEqual(scores.shape, (5, net.BINS))
                torch.testing.assert_close(scores[:1], predictor(summary[:1], grid[:1]))
                altered = predictor(summary.flip(0), grid)
                reversed_grid = predictor(summary, grid.flip(1))
                if mode in ("bag", "ordered"):
                    torch.testing.assert_close(scores, altered)
                else:
                    self.assertFalse(torch.allclose(scores, altered))
                if mode in ("bag", "global"):
                    torch.testing.assert_close(scores, reversed_grid)
                else:
                    self.assertFalse(torch.allclose(scores, reversed_grid))
                if mode == "global":
                    torch.testing.assert_close(scores, predictor(summary, grid * 0))
                else:
                    with self.assertRaisesRegex(ValueError, "grid"):
                        predictor(summary, grid[:, :48])

    def test_cdf_distance_and_pair_loss_against_independent_scalar_calculation(self):
        # Test singleton, ties, reversed ordering and a wide range of scores.
        for levels in ([4], [3, 3], [1, 2], [8, 0, 3, 3, 6]):
            logits = torch.randn(len(levels), 9, requires_grad=True)
            marks = torch.tensor(levels) / 8
            value = net.loss(logits, marks)
            p = np.exp(logits.detach().numpy().astype(float))
            p /= p.sum(1, keepdims=True)
            estimate = p @ (np.arange(9) / 8)
            torch.testing.assert_close(net.estimate(logits), torch.tensor(estimate, dtype=torch.float))
            single, order, denominator = 0.0, 0.0, 0.0
            for i, k in enumerate(levels):
                cdf = sum((sum(p[i, : j + 1]) - float(j >= k)) ** 2 for j in range(9)) / 9
                single += (estimate[i] - k / 8) ** 2 + 0.35 * cdf - 0.025 * math.log(p[i, k])
                for j, r in enumerate(levels):
                    if k > r:
                        w = 2 * (k - r) / 8
                        order += w * math.log1p(math.exp(-7 * (estimate[i] - estimate[j])))
                        denominator += w
            expected = single / len(levels) + 0.08 * order / max(1.0, denominator)
            self.assertAlmostEqual(value.item(), expected, places=6)
            torch.testing.assert_close(value, net.loss(logits.flip(0), marks.flip(0)))
            value.backward()
            self.assertTrue(torch.isfinite(logits.grad).all())
            self.assertGreater(logits.grad.abs().sum().item(), 0.0)

    def test_tiny_training_requires_only_active_marks_and_is_reproducible(self):
        features = torch.randn(6, 4), torch.randn(6, 49, 3)
        train = np.arange(4)
        held = np.arange(4, 6)
        ratings = torch.tensor([0.25, 0.5, 1.0, 0.0])
        with patch.object(ds, "check_stop"):

            def run(y):
                return fit.fit(features, y, train, held, "global", 194, (1, 2), "cpu")

            scores = run(ratings)
            np.testing.assert_array_equal(
                scores, run(torch.cat([ratings, torch.full((2,), float("nan"))]))
            )
        self.assertEqual(scores.shape, (2, 2))
        self.assertTrue(((0 <= scores) & (scores <= 1)).all())


if __name__ == "__main__":
    unittest.main(verbosity=2)
