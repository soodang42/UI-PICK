"""Synthetic checks for circular color prediction and mobile measurement.

Run independently with python -B -m training.test_museum. No dataset, images
on disk, training checkpoints, GPU, or remote requests are needed.
"""

from io import BytesIO
import math
import os
from pathlib import Path
import sys
from types import SimpleNamespace
import unittest
from unittest.mock import patch


def setUpModule():
    global np, torch, net, mobile, Image
    if __name__ != "__main__":
        raise unittest.SkipTest("Run separately with python -B -m training.test_museum")
    local = Path(__file__).resolve().parents[1] / ".local"
    if not (local / "torch-deps" / "torch").is_dir():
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
    sys.path[:0] = [str(local / folder) for folder in ("torch-deps", "vision-deps")]
    import numpy as np
    import torch
    from PIL import Image

    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    # Skip unrelated network weights and geometry training. The color models,
    # role definitions, pixel bounds and measurement routines are all real.
    sys.modules.update(
        {
            "training.visual_encoder": SimpleNamespace(LOCAL=Path("synthetic"), np=np),
            "training.appearance_mobile": SimpleNamespace(METADATA=None),
            "training.layout_flow": SimpleNamespace(
                np=np, torch=torch, nn=torch.nn, F=torch.nn.functional
            ),
        }
    )
    from training import museum_net as net, museum_mobile as mobile


class HueModel(unittest.TestCase):
    def setUp(self):
        torch.manual_seed(42369)
        self.grid = net.grid("cpu")
        self.colors = torch.tensor(
            [
                [[0.30, 0.05, -0.10], [0.50, 0.12, 0.08], [0.70, -0.03, 0.11]],
                [[0.77, 0.11, 0.02], [0.44, -0.06, -0.03], [0.10, 0.19, 0.11]],
                [[0.45, -0.15, 0.17], [0.40, 0.12, -0.12], [0.81, 0.11, 0.04]],
            ]
        )
        self.keep = torch.tensor([[True, True, True], [True, True, False], [True, False, False]])

    def test_target_and_group_never_change_predictors(self):
        x = self.colors.numpy()
        count = self.keep.sum(1).numpy()
        g = np.arange(len(x))
        a = net.pack((x, x[:, 0], g, count), "cpu")
        b = net.pack((x, x[:, 1], g + 14, count), "cpu")
        torch.testing.assert_close(a[:2], b[:2])
        torch.testing.assert_close(a[1], self.keep)
        self.assertFalse(torch.equal(a[2], b[2]))
        torch.testing.assert_close(a[2].norm(dim=1), torch.ones(3))
        torch.testing.assert_close(net.with_baselines(*a, self.grid), net.with_baselines(*b, self.grid))
        with self.assertRaises(ValueError):
            net.pack((x, np.zeros((3, 3)), g, count), "cpu")

    def test_masking_permutation_and_gradient(self):
        for kind in net.MODELS:
            with self.subTest(kind=kind):
                model = net.Colors(kind, width=12)
                x = self.colors.clone().requires_grad_()
                p = model(x, self.keep, self.grid)
                self.assertTrue((p >= 0).all())
                torch.testing.assert_close(p.sum(1), torch.ones(3))
                alternate = x.detach().masked_fill(~self.keep[:, :, None], 0.21)
                torch.testing.assert_close(p, model(alternate.flip(1), self.keep.flip(1), self.grid))
                torch.testing.assert_close(p[:1], model(x[:1], self.keep[:1], self.grid))
                truth = net.problem(self.grid[[4, 0, -1]], self.grid)
                net.objective(p, truth).mean().backward()
                for param in model.parameters():
                    self.assertTrue(torch.isfinite(param.grad).all())
                self.assertTrue((x.grad[~self.keep] == 0).all())
                self.assertTrue((x.grad[self.keep] != 0).any())

    def test_global_hue_rotation_shifts_distribution_and_preserves_loss(self):
        shift = 13
        a, b = self.grid[shift].tolist()
        rotation = torch.tensor([[a, b], [-b, a]])
        rotated = self.colors.clone()
        rotated[:, :, 1:] = self.colors[:, :, 1:] @ rotation
        t = self.grid[[0, 20, -1]]
        truth, shifted = (net.problem(y, self.grid) for y in (t, t @ rotation))
        torch.testing.assert_close(shifted, truth.roll(shift, 1))
        for kind in net.MODELS:
            with self.subTest(kind=kind):
                model = net.Colors(kind, width=12)
                p, q = (model(x, self.keep, self.grid) for x in (self.colors, rotated))
                torch.testing.assert_close(q, p.roll(shift, 1))
                torch.testing.assert_close(net.objective(p, truth), net.objective(q, shifted))

    def test_rounding_at_inclusive_thirty_degree_boundary(self):
        scores = torch.eye(net.BINS)
        unit = self.grid.roll(6, dims=0)
        labels = net.metrics(scores, unit, self.grid)
        np.testing.assert_array_equal(labels[:, 1], np.ones(net.BINS))
        direction, _ = net.expected(torch.full_like(scores, 1 / net.BINS), self.grid)
        torch.testing.assert_close(direction, torch.zeros_like(direction))

    def test_neutral_or_fully_masked_input_cannot_prefer_an_angle(self):
        neutral = self.colors.clone()
        neutral[:, :, 1:] = torch.tensor([0.002, -0.003])
        neutral[~self.keep] = self.colors[~self.keep]
        uniform = torch.full((3, net.BINS), 1 / net.BINS)
        for kind in net.MODELS:
            model = net.Colors(kind, width=12)
            torch.testing.assert_close(model(neutral, self.keep, self.grid), uniform)
            torch.testing.assert_close(
                model(self.colors, ~torch.ones_like(self.keep), self.grid), uniform
            )
        score = net.metrics(uniform, self.grid[:3], self.grid)
        np.testing.assert_allclose(score[:, 0], 90.0)
        np.testing.assert_allclose(score[:, 1], 1 / 6)
        np.testing.assert_allclose(score[:, 2], math.log(net.BINS), rtol=1e-6)

    def test_wrap_around_and_equal_opposites(self):
        p = torch.zeros((4, net.BINS))
        p[0, -1] = 1.0
        p[1, [1, -1]] = 0.5
        p[2, [0, net.BINS // 2]] = 0.5
        p[3, net.BINS // 2] = 1.0
        truth = self.grid[[1, 0, 0, 0]]
        angle, close, _, conf = net.metrics(p, truth, self.grid).T
        np.testing.assert_allclose(angle, [720 / net.BINS, 0.0, 90.0, 180.0], atol=0.001)
        np.testing.assert_allclose(close, [1, 1, 1 / 6, 0])
        np.testing.assert_allclose(conf, [1, math.cos(math.tau / net.BINS), 0, 1], atol=1.0e-6)


def jpeg(rgb):
    buf = BytesIO()
    Image.fromarray(rgb).save(buf, "JPEG", quality=100, subsampling=0)
    return buf.getvalue()


def screen():
    image = np.full((640, 360, 3), 255, dtype=np.uint8)
    image[:320] = np.random.default_rng(95).integers(0, 255, (320, 360, 3), dtype=np.uint8)
    image[400:480, :200] = [198, 6, 37]
    image[428:442, 45:145] = 255
    image[550:565, 170:250] = [0, 30, 155]
    return image


def read(rgb, *boxes):
    data = jpeg(rgb)
    row = dict(group=316, boxes=boxes)
    return mobile.observation(data, row, mobile.layers.measure(data, row))


class Swatches(unittest.TestCase):
    photo = [5, 0, 1000, 0, 500]
    button = [4, 0, 555, 625, 750]
    label = [1, 430, 780, 825, 945]

    def test_known_oklab_primaries_and_commission_centers(self):
        rgb = np.array([[0, 0, 0], [255, 255, 255], [255, 0, 0]], np.uint8)
        tile = np.repeat(rgb, 300, axis=0).reshape(30, 30, 3)
        np.testing.assert_allclose(
            mobile.tones(tile),
            [[0.0, 0.0, 0.0], [1.0, 0.0, 0.0], [0.6279554, 0.2248631, 0.1258463]],
            atol=1.0e-6,
        )
        # Empty center updates on a monochrome sample must preserve the seed.
        np.testing.assert_allclose(mobile.tones(np.zeros_like(tile)), 0.0)

    def test_button_priority_ink_fallback_and_artwork_isolation(self):
        rgb = screen()
        palette, target, group, kind = read(rgb, self.photo, self.button, self.label)
        self.assertEqual((group, kind), (316, 4))
        self.assertEqual(palette.shape, (3, 3))
        self.assertGreater(target[1], 0.1)
        fallback = read(rgb, self.photo, self.label)
        self.assertEqual(fallback[3], 1)
        self.assertLess(fallback[1][2], -0.1)
        rgb[400:480, :200] = rgb[400:480, :200, ::-1]
        changed, other, *_ = read(rgb, self.photo, self.button, self.label)
        np.testing.assert_array_equal(palette, changed)
        self.assertGreater(np.linalg.norm(target - other), 0.1)

    def test_reject_one_pixel_overlap_in_either_coordinate_space(self):
        # Touching normalized bounds can share one pixel after rounding in
        # the real JPEG only (height 624) or the 1280px measurement only.
        for height, edge in [(624, 725), (800, 505)]:
            rgb = np.random.default_rng(5).integers(
                0, 255, (height, height * 9 // 16, 3), dtype=np.uint8
            )
            props = np.zeros((2, 20), np.float32)
            props[1, [0, 1, 3, 9, 10, 11, 14]] = [0.5, 0.1, 1.0, 0.45, 0.08, 0.89, 0.4]
            row = dict(group=1, boxes=[[5, 0, 1000, 0, edge], [4, 0, 720, edge, 900]])
            blob = jpeg(rgb)
            self.assertEqual(mobile.observation(blob, row, props), "noAccent")
            row["boxes"][1][3] += 5
            self.assertEqual(mobile.observation(blob, row, props)[3], 4)

    def test_flat_small_or_inseparable_artwork_is_excluded(self):
        rgb = screen()
        self.assertEqual(read(rgb, self.button), "noImage")
        self.assertEqual(read(rgb, [5, 0, 350, 0, 100], self.button), "noImage")
        # A smaller nonoverlapping photo must not rescue an overlapping main one.
        self.assertEqual(read(rgb, [5, 0, 1000, 0, 660], self.photo, self.button), "noAccent")
        rgb[:320] = 120
        self.assertEqual(read(rgb, self.photo, self.button), "flat")

    def test_final_cohort_needs_full_set_and_frozen_choices(self):
        with patch.object(mobile, "STORE") as folder:
            marker = folder.__truediv__.return_value
            marker.is_file.return_value = False
            with self.assertRaises(ValueError):
                mobile.guard(mobile.TOTAL, "final")
            marker.is_file.return_value = True
            with self.assertRaises(ValueError):
                mobile.guard(mobile.TOTAL - 1, "final")
            mobile.guard(mobile.TOTAL, "final")


if __name__ == "__main__":
    unittest.main(verbosity=2)
