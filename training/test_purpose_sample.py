"""Run alone with python -B -m training.test_purpose_sample.

All predictions and references here are synthetic. No files, model checkpoints,
user prompts, external services or original research datasets are needed.
"""

from hashlib import sha256
import json
import os
from pathlib import Path
import sys
from types import SimpleNamespace
import unittest
from unittest.mock import patch


def setUpModule():
    global torch, np, sample, check
    if __name__ != "__main__":
        raise unittest.SkipTest("Standalone only: python -B -m training.test_purpose_sample")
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
    sys.path[:0] = [str(local / name) for name in ("torch-deps", "ui-clip-deps")]
    import numpy as np
    import torch

    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    torch.set_grad_enabled(False)
    dependencies = SimpleNamespace(
        np=np, LOCAL=Path("synthetic"), sha256=sha256, WEIGHT="e5", TOKEN="tok"
    )
    sys.modules.update(
        {
            "training.visual_encoder": dependencies,
            "training.semantic_briefs": dependencies,
            "training.appearance_mobile": SimpleNamespace(METADATA="app"),
            "training.placement_data": SimpleNamespace(
                DIRECTORY=Path("synthetic"), SOURCES={"train": "a", "valid": "b", "test": "c"}
            ),
            "training.interface_features": SimpleNamespace(),
            "training.night_train": SimpleNamespace(awake=None),
        }
    )
    from training import purpose_sample as sample, purpose_check as check


class Scripted:
    """Force only the stopping times. All live coordinates still use sampler noise."""

    def __init__(self):
        self.history = []
        self.readout = (self.role, self.lower, self.upper, self.lower, self.upper)
        self.next = (lambda i: 0,) * 4

    def context(self, tokens, flags):
        self.history.append((tokens.clone(), flags.clone()))
        return flags[:, None]

    def role(self, flags):
        x = torch.full((len(flags), sample.m.DIM), -500.0)
        continuing = flags[:, 0] >= len(self.history)
        x[torch.arange(len(flags)), continuing.long()] = 0.0
        return x

    @staticmethod
    def lower(flags):
        x = torch.zeros(len(flags), sample.m.QUANTA + 1)
        x[:, -1] = 500.0  # Invalid lower edge at the maximum.
        return x

    @staticmethod
    def upper(flags):
        x = torch.zeros(len(flags), sample.m.QUANTA + 1)
        x[:, 0] = 500.0  # Invalid upper edge at the minimum.
        return x


class Generator(unittest.TestCase):
    def setUp(self):
        self.enterContext(patch.object(sample.data, "stop"))
        torch.manual_seed(12638)

    def test_early_eos_keeps_other_rows_noise_and_exact_causal_windows(self):
        flags = torch.tensor([[0.0, 0.0], [3.0, 1.0], [69.0, 2.0], [500.0, 3.0]])
        before = torch.get_rng_state()
        net = Scripted()
        result = sample.synthesize(net, flags, 897)
        torch.testing.assert_close(before, torch.get_rng_state())
        np.testing.assert_array_equal(result, sample.synthesize(Scripted(), flags, 897))
        changed = flags.clone()
        changed[:2, 0] = 80.0
        extended = sample.synthesize(Scripted(), changed, 897)
        np.testing.assert_array_equal(result[2:], extended[2:])
        self.assertFalse(np.array_equal(result, sample.synthesize(Scripted(), flags, 896)))
        self.assertEqual(result.shape, (4, sample.GUARD, 5))
        self.assertEqual(len(net.history), sample.GUARD)
        for i, length in enumerate([0, 3, 69, sample.GUARD]):
            self.assertTrue((result[i, length:] == 0).all())
            live = result[i, :length]
            self.assertTrue((live[:, 0] == 1).all())
            self.assertTrue((live[:, 1::2] < live[:, 2::2]).all())
            self.assertTrue((live[:, 2::2] <= sample.m.QUANTA).all())
        history = np.vstack([sample.m.BOS, result[-1]])
        for step, (x, features) in enumerate(net.history):
            start = sample.m.window_start(step)
            np.testing.assert_array_equal(x[-1], history[start : step + 1])
            torch.testing.assert_close(features, flags[flags[:, 0] >= step])

    def test_trial_changes_reference_only_after_free_generation(self):
        # Capture outputs at the boundary between generation and assessment.
        net = sample.fit.model(16, 1).eval()
        net.readout[0][-1].bias[0] += 2.0
        text = torch.randn(4, sample.fit.D)
        ids = np.array([[[0, 1]], [[2, 3]]])
        apps = np.array([181, 28])
        lengths = np.array([5, 4, 5, 4])
        a = np.array([[[1, 0, 2, 0, 2]], [[4, 7, 10, 6, 9]]], np.uint8)
        b = np.repeat(a[::-1], 3, axis=1)
        with (
            patch.object(sample, "OUT") as out,
            patch.object(sample.fit, "load", return_value=(net, {"weights": "unit"})),
            patch.object(sample.np, "savez_compressed"),
            patch.object(sample, "evaluate", wraps=sample.evaluate) as audit,
            patch("builtins.print"),
        ):
            out.__truediv__.return_value.exists.return_value = False
            for gold in (a, b):
                raw = (text.numpy(), ids, apps, gold, text, lengths, set())
                metrics, _ = sample.trial("short", 81, "valid", raw, "cpu")
                self.assertEqual(metrics.shape, (2, sample.REPEATS, len(sample.COLUMNS)))
            calls = audit.call_args_list
            self.assertEqual(len(calls), sample.REPEATS * 2)
            for first, second in zip(calls[: sample.REPEATS], calls[sample.REPEATS :]):
                np.testing.assert_array_equal(first.args[0], second.args[0])


class Geometry(unittest.TestCase):
    a = (1, 0, 10, 0, 10)
    b = (1, 5, 15, 0, 10)
    c = (2, 0, 5, 0, 10)

    def test_one_to_one_role_constrained_matches_and_half_overlap(self):
        half = (1, 0, 5, 0, 10)
        for u, v, expected in (
            ([], [self.a], [0] * 4),
            ([self.a], [self.c], [0] * 4),
            ([self.a], [half], [1, 1, 0.5, 1]),
            ([self.a], [self.b], [1, 1, 1 / 3, 0]),
            ([self.a, self.a], [self.a], [2 / 3, 1, 2 / 3, 2 / 3]),
            ([self.a, self.c], [self.b, self.a], [0.5, 2 / 3, 0.5, 0.5]),
            ([self.a, self.b], [self.b, self.a], [1] * 4),
        ):
            np.testing.assert_allclose(sample.distance(u, v), expected)
            if u:
                np.testing.assert_allclose(sample.distance(v, u), expected)
        with self.assertRaisesRegex(ValueError, "Degenerate"):
            sample.distance([(1, 8, 8, 2, 9)], [self.a])
        with self.assertRaisesRegex(ValueError, "reference"):
            sample.distance([self.a], [])

    def test_all_generator_statistics_include_empty_duplicates_and_censoring(self):
        z = (0,) * 5
        a, b, c = self.a, self.b, self.c
        output = np.array([[z, z, z], [b, a, z], [c, c, c]], np.uint8)
        gold = np.array([[a, b], [a, b], [a, c]], np.uint8)
        known = {sample.fingerprint(np.array([z, c, c, c]))}
        observed = sample.evaluate(output, gold, known)
        self.assertEqual(
            sample.COLUMNS,
            (
                "inventoryF1",
                "categoryF1",
                "areaIoUF1",
                "overlap50F1",
                "absoluteCountError",
                "partial",
                "duplicate",
                "aligned",
                "tooFew",
                "censored",
                "copyTrain",
                "copyTarget",
            ),
        )
        np.testing.assert_allclose(
            observed,
            [
                [0, 0, 0, 0, 2, 0, 0, 0, 1, 0, 0, 0],
                [1, 1, 1, 1, 0, 0.5, 0, 1, 1, 0, 0, 1],
                [0.4, 2 / 3, 0.4, 0.4, 1, 0, 1, 1, 0, 1, 1, 0],
            ],
        )
        with self.assertRaises(ValueError):
            sample.evaluate(output, gold[:2], known)

    def test_reordered_or_padded_train_copy_still_fails_input_gate(self):
        train = (None, None, None, np.array([[self.a, self.c]]))
        held = (np.zeros((1, 4)), None, None, np.array([[self.c, self.a, (0,) * 5]]))
        with (
            patch.object(sample, "lengths", return_value=None),
            patch.object(sample.data, "load", side_effect=[held, train]),
        ):
            with self.assertRaisesRegex(ValueError, "Repeated screen"):
                sample.inputs("valid", "cpu")


class Controls(unittest.TestCase):
    def test_caption_mapping_requires_exact_local_reindexing(self):
        rows = [(4, [], [[0, 3], [5, 3]]), (9, [], [[4, 3]])]
        words = ["abcd", "unused", "unused", "a", "abc", "ab"]
        ids = np.array([[[0, 1], [3, 1]], [[2, 1], [-1, -1]]])
        with patch.object(sample.data, "records", return_value=({"valid": rows}, words)):
            np.testing.assert_array_equal(sample.lengths("valid", ids), [4, 1, 3, 2])
            ids[0, 1, 0] = 1
            with self.assertRaisesRegex(ValueError, "identifiers"):
                sample.lengths("valid", ids)
            ids[1, 1] = 0
            with self.assertRaisesRegex(ValueError, "Mapping"):
                sample.lengths("valid", ids)

    def test_foreign_controls_match_both_lengths_and_exclude_same_app_and_captions(self):
        ids = np.array([[0, 1], [2, 3], [0, 4], [5, 1], [6, 7], [8, 9]])
        sizes = np.array([10, 5, 10, 5, 5, 10, 10, 7, 11, 5])
        apps = np.array([1, 1, 3, 4, 5, 6])
        selected = sample.controls(ids, apps, sizes, 523)
        np.testing.assert_array_equal(selected, sample.controls(ids, apps, sizes, 523))
        self.assertEqual(selected[0], 5)
        for i, j in enumerate(selected):
            self.assertNotEqual(apps[i], apps[j])
            self.assertTrue((ids[i] != ids[j]).all())
            distances = [
                sum(abs(sizes[ids[i]] - sizes[ids[k]]))
                for k in range(len(ids))
                if apps[k] != apps[i] and (ids[i] != ids[k]).all()
            ]
            self.assertEqual(sum(abs(sizes[ids[i]] - sizes[ids[j]])), min(distances))
        with self.assertRaisesRegex(ValueError, "applications"):
            sample.controls(ids, np.ones_like(apps), sizes, 3)

    def test_nearest_uses_only_short_captions_not_padding_or_full_text(self):
        x = np.array([[1, 0], [0, 1], [-1, 0], [-0.8, 0.6]], np.float32)
        train = (x, np.array([[[1, 0], [-1, -1]]]), None, None)
        ids = np.array([[[0, 1], [0, 3]], [[0, 2], [-1, -1]]])
        raw = (x, ids, None, None, None, None, None)
        precision = torch.get_float32_matmul_precision()
        with patch.object(sample.data, "load", return_value=train), patch.object(sample.data, "stop"):
            np.testing.assert_allclose(check.novelty(raw, "cpu"), [0.0, -1.0])
        self.assertEqual(precision, torch.get_float32_matmul_precision())

    def test_report_is_paired_by_app_and_handles_empty_slices(self):
        apps = np.array([42, 42, 7, 9])
        mask = np.array([True, True, True, False])
        base = np.array([[0.0, 1.0], [0.2, 1.0], [0.9, 0.0], [1.0, 1.0]])
        rows = {k: base.copy() for k in check.KEYS}
        rows["short"] += [0.01, -0.03]
        report = check.report(rows, apps, mask)
        self.assertEqual((report["apps"], report["screens"]), (2, 3))
        np.testing.assert_allclose(report["mean"]["blank"], [0.5, 0.5])
        for name in ("short/blank", "short/short-other"):
            delta = report["differences"][name]
            np.testing.assert_allclose(delta["delta"], [0.01, -0.03])
            np.testing.assert_allclose(delta["intervals"], [[0.01, 0.01], [-0.03, -0.03]])
        self.assertIsNone(check.report(rows, apps, np.zeros_like(mask)))

    def test_final_check_is_closed_until_frozen_and_only_available_once(self):
        with (
            patch.object(check, "LOCK") as lock,
            patch.object(check, "FINAL") as result,
            patch.object(check, "config", return_value={"source": "current"}),
            patch.object(sample, "inputs") as inputs,
        ):
            result.exists.return_value = False
            for version, advance in (("other", True), ("current", False)):
                lock.read_bytes.return_value = json.dumps(
                    dict(config={"source": version}, advance=advance)
                )
                with self.assertRaisesRegex(ValueError, "development gate"):
                    check.check("test")
            result.exists.return_value = True
            with self.assertRaisesRegex(ValueError, "Already checked"):
                check.check("test")
            inputs.assert_not_called()


if __name__ == "__main__":
    unittest.main(verbosity=2)
