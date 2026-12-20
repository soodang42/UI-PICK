"""Synthetic CPU comparisons. Run python -B -m training.test_outline_metrics."""

from hashlib import sha256
import os
from pathlib import Path
import sys
from types import SimpleNamespace
import unittest


def setUpModule():
    global np, metrics, reference
    if __name__ != "__main__":
        raise unittest.SkipTest("Standalone only: python -B -m training.test_outline_metrics")
    local = Path(__file__).resolve().parents[1] / ".local"
    if not (local / "torch-deps/torch").is_dir():
        raise unittest.SkipTest("Local dependencies for the original scorer unavailable")
    os.environ.update(CUDA_VISIBLE_DEVICES="", HF_HUB_OFFLINE="1", HF_HUB_DISABLE_TELEMETRY="1")
    for key in ("OMP_NUM_THREADS", "MKL_NUM_THREADS", "OPENBLAS_NUM_THREADS"):
        os.environ[key] = "1"
    sys.path[:0] = [str(local / name) for name in ("torch-deps", "ui-clip-deps")]
    import numpy as np
    import torch

    torch.set_num_threads(1)
    torch.set_grad_enabled(False)
    # Load the original scoring functions, isolating unrelated encoders and I/O.
    deps = SimpleNamespace(np=np, LOCAL=Path("synthetic"), sha256=sha256, WEIGHT="", TOKEN="")
    sys.modules.update(
        {
            "training.visual_encoder": deps,
            "training.semantic_briefs": deps,
            "training.appearance_mobile": SimpleNamespace(METADATA="app"),
            "training.placement_data": SimpleNamespace(DIRECTORY=Path("synthetic"), SOURCES={}),
            "training.interface_features": SimpleNamespace(),
            "training.night_train": SimpleNamespace(awake=None),
        }
    )
    from training import outline_metrics as metrics, purpose_sample as reference


def synthetic(rng, sizes, width):
    out = np.zeros((len(sizes), width, 5), dtype=np.uint8)
    for row, count in zip(out, sizes, strict=True):
        start = rng.integers(0, 48, size=(count, 2))
        row[:count, 0] = rng.integers(1, 14, count)
        row[:count, 1::2] = start
        row[:count, 2::2] = rng.integers(start + 1, 49)
    return out


class OutlineMetrics(unittest.TestCase):
    def compare(self, x, y, known=()):
        # Only the old stop condition requires at least one output slot.
        old = x if x.shape[1] else np.zeros((len(x), 1, 5), dtype=x.dtype)
        expected = reference.evaluate(old, y, known)
        expected[:, 9] = (x[..., 0] > 0).sum(1) > 96
        actual = metrics.evaluate(x, y, known)
        self.assertEqual(actual.dtype, np.float64)
        self.assertEqual(actual.shape, (len(x), 12))
        np.testing.assert_allclose(actual, expected, rtol=0, atol=1e-14)
        return actual

    def test_columns_and_empty_predictions(self):
        columns = list(reference.COLUMNS)
        columns[9] = "over"
        self.assertEqual(tuple(columns), metrics.COLUMNS)
        self.assertEqual(metrics.GRID, reference.m.QUANTA)
        self.assertEqual(metrics.ROLES + 1, reference.m.DIM)
        y = np.array([[[1, 0, 48, 0, 48]]])
        for width in (0, 1, 12):
            x = np.zeros((1, width, 5), dtype=np.uint8)
            result = self.compare(x, y, {b""})
            np.testing.assert_array_equal(result[0], [0, 0, 0, 0, 1, 0, 0, 0, 1, 0, 1, 0])
        self.assertEqual(metrics.evaluate(y[:0], y[:0], set()).shape, (0, 12))

    def test_variable_width_comparison_including_the_study_limit(self):
        rng = np.random.default_rng(2849)
        counts = [0, 1, 2, 3, 46, 48, 64, 95, 96, 97, 132]
        x = synthetic(rng, counts, 132)
        y = synthetic(rng, [1, 2, 3, 4, 9, 13, 64, 95, 96, 1, 89], 96)
        values = self.compare(x, y)
        np.testing.assert_array_equal(values[:, 9], np.array(counts) > 96)
        np.testing.assert_array_equal(values[:, 8], np.array(counts) < 3)
        self.assertEqual(self.compare(x[8:9, :96], y[8:9])[0, 9], 0)
        self.assertEqual(self.compare(x[9:10], y[9:10])[0, 9], 1)

    def test_role_sensitive_permutation_duplicate_and_membership(self):
        one, two = [1, 0, 48, 0, 1], [13, 0, 48, 0, 1]
        x = np.array([[two, one], [one, one], [one, two]])
        y = np.array([[one, two], [two, one], [two, two]])
        values = self.compare(x, y, {reference.fingerprint(y[0])})
        np.testing.assert_array_equal(values[:, 6], [0, 1, 0])
        np.testing.assert_array_equal(values[:, 10], [1, 0, 1])
        np.testing.assert_array_equal(values[:, 11], [1, 0, 0])
        self.assertEqual(values[1, 2], 0.5)

    def test_partial_overlap_strict_edges_and_all_active_roles(self):
        rows = [[[1, 0, 20, 0, 48], [2, x, x + 20, 0, 48]] for x in (15, 14, 1, 2)]
        x = np.array(rows, dtype=np.uint8)
        scores = self.compare(x, x)
        np.testing.assert_array_equal(scores[:, 5], [0, 0.5, 0, 0.5])
        kinds = np.arange(1, 14)
        u = np.repeat(x[1:2], len(kinds), axis=0)
        u[:, 1, 0] = kinds
        scores = self.compare(u, u)
        np.testing.assert_array_equal(scores[:, 7], np.isin(kinds, [1, 2, 6, 7, 8, 9, 10]))

    def test_half_iou_and_independent_assignment(self):
        # Exact half, just below half, and a crowded bipartite graph with
        # duplicate edges and no perfect same-role matching.
        x = np.array([[[1, 0, 48, 0, 48]], [[1, 0, 48, 0, 48]]])
        y = np.array([[[1, 0, 24, 0, 48]], [[1, 0, 23, 0, 48]]])
        np.testing.assert_array_equal(self.compare(x, y)[:, 3], [1, 0])
        a, b = [1, 0, 15, 0, 20], [1, 25, 45, 1, 48]
        scores = self.compare(np.array([[a, a, b]]), np.array([[a, b, b]]))
        self.assertAlmostEqual(scores[0, 3], 2 / 3)

    def test_random_sets_reordered_batches_and_noncontiguous_memory(self):
        rng = np.random.default_rng(378)
        n = 341
        x = synthetic(rng, rng.integers(0, 115, n), 120)
        y = synthetic(rng, rng.integers(1, 97, n), 96)
        x[::7, :96] = y[::7]
        x[::7, 96:] = 0
        known = {reference.fingerprint(row) for row in x[::4]}
        self.compare(x[::-1], y.astype(np.int64)[::-1], known)
        x[:, :, 0] = np.minimum(x[:, :, 0], 1)
        y[:, :, 0] = np.minimum(y[:, :, 0], 1)
        self.compare(x[:40], y[:40])

    def test_invalid_arrays_rejected_before_cast(self):
        good = np.array([[[1, 0, 1, 47, 48]]])
        pad = np.zeros_like(good)
        for invalid in (
            good.astype(float),
            good.astype(bool),
            good[:, :, 1:],
            good[0],
            np.concatenate((pad, good), axis=1),
            np.array([[[0, 0, 1, 1, 2]]]),
            np.array([[[1, -1, 12, 0, 1]]]),
            np.array([[[1, 3, 3, 45, 47]]]),
            np.array([[[1, 0, 2, 1, 49]]]),
            np.array([[[14, 0, 1, 0, 1]]]),
            np.array([[[257, 0, 1, 0, 1]]], dtype=np.uint64),
            good[:0],
        ):
            with self.assertRaises(ValueError):
                metrics.evaluate(invalid, good, set())
            with self.assertRaises(ValueError):
                metrics.evaluate(good, invalid, set())
        with self.assertRaises(ValueError):
            metrics.evaluate(good, pad, set())


if __name__ == "__main__":
    unittest.main()
