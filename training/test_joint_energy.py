"""In-memory CPU checks. Run alone with python -B -m training.test_joint_energy.

Use the real samplers, objective and estimators, with an invented categorical
vocabulary and no access to training batches, user studies or model files.
"""

from hashlib import sha256
import os
from pathlib import Path
import sys
from types import SimpleNamespace
import unittest
from unittest.mock import patch


def setUpModule():
    global j, np, torch
    if __name__ != "__main__":
        raise unittest.SkipTest("Standalone only: python -B -m training.test_joint_energy")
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
    sys.path.insert(0, str(deps / "torch-deps"))
    import numpy as np
    import torch

    torch.set_num_threads(1)
    torch.set_num_interop_threads(1)
    # Import the field definitions without opening the server's bundled model.
    values = {}
    sys.modules["server.atelier_online"] = SimpleNamespace(VALUES=values, BASE="ab" * 32)
    with patch.object(Path, "exists", return_value=False):
        from server import choice_energy as live
    fields = live.CONTEXT + "medium shot light hue chroma".split()
    values.update({k: tuple(range(2 + i % 5)) for i, k in enumerate(fields)})
    # Shuffle column order in the mock packed matrix to catch accidental
    # reliance on model order instead of the declared column names.
    sys.modules.update(
        {
            "training.sequence_fit": SimpleNamespace(torch=torch, SEEDS=(17, 23)),
            "training.night_train": SimpleNamespace(OUT=Path("synthetic-only")),
            "training.fast_exercises": SimpleNamespace(COLUMNS=tuple(reversed(fields)), block=None),
        }
    )
    from training import joint_energy as j


def toy(products=3):
    sizes, _ = j.vocabulary(j.FIELDSETS["extended"])
    rng = np.random.default_rng(1954)
    return rng.integers(0, sizes, size=(24 * products, len(sizes)), dtype=np.int32)


def memory_batch(number):
    length = len(j.pair.COLUMNS)
    raw = (np.arange(length, dtype=np.uint8) + number).tobytes() * 7272
    blob = bytes.fromhex(j.data.BASE) + sha256(raw).digest() + raw
    return SimpleNamespace(read_bytes=lambda: blob)


class GroupedData(unittest.TestCase):
    def test_dataset_checks_distinct_matrices_and_restores_field_order(self):
        # Use integer stand-ins for paths so sorted() still has a defined order.
        class File(int):
            def read_bytes(self):
                return memory_batch(int(self)).read_bytes()

        groups = np.repeat(np.arange(303) % 8, 24)
        with (
            patch.object(j.folds, "partitions", return_value=groups),
            patch.object(Path, "glob", return_value=list(map(File, reversed(range(16))))) as files,
            patch.object(Path, "read_bytes", side_effect=AssertionError("Real file access")),
            patch.object(Path, "mkdir", side_effect=AssertionError("Output side effect")),
        ):
            rows, tags, hashes = j.dataset()
            width = len(j.FIELDSETS["extended"])
            self.assertEqual(rows.shape, (16, 7272, width))
            np.testing.assert_array_equal(tags, groups)
            self.assertEqual(len(set(hashes)), 16)
            for index in (0, 7, 15):
                np.testing.assert_array_equal(rows[index, 11], np.arange(width)[::-1] + index)
            files.return_value = [File(3)] * 16
            with self.assertRaisesRegex(ValueError, "distinct"):
                j.dataset()
            files.return_value = [SimpleNamespace(read_bytes=lambda: b"truncated")]
            with self.assertRaisesRegex(ValueError, "Incompatible"):
                j.dataset()

    def test_whole_product_groups_held_out_across_every_matrix(self):
        groups = np.repeat([7, 33, 1, 33, 7], 24)
        batches = np.stack([toy(5) for _ in range(4)])
        batches[:, :, 0] = np.arange(len(batches))[:, None]
        batches[:, :, 1] = np.arange(len(groups))
        reference = batches.copy()
        train, held = j.split(batches, groups, 33)
        np.testing.assert_array_equal(held[:, 1], np.flatnonzero(groups == 33))
        np.testing.assert_array_equal(held[:, 0], 0)
        self.assertFalse(np.isin(train[:, 1], held[:, 1]).any())
        np.testing.assert_array_equal(train[:, 1], np.tile(np.flatnonzero(groups != 33), 3))
        np.testing.assert_array_equal(train[:, 0], np.repeat([1, 2, 3], 72))
        train.fill(-1)
        held.fill(-1)
        np.testing.assert_array_equal(batches, reference)
        with self.assertRaisesRegex(ValueError, "No such group"):
            j.split(batches, groups, 100)
        groups[23] = 33
        with self.assertRaisesRegex(ValueError, "crossed groups"):
            j.split(batches, groups, 33)

    def test_sampler_group_columns_are_shared_by_all_models(self):
        expected = {
            "type": "align bodyAlign weight body",
            "buttons": "button icon label height round",
            "tabs": "bar active tabSize inset",
            "layout": "place action span headline",
        }
        self.assertEqual(tuple(j.pair.GROUPS), tuple(expected))
        flat = [k for family in j.FAMILIES for k in family]
        self.assertEqual(len(flat), len(set(flat)))
        for fields in j.FIELDSETS.values():
            self.assertEqual(len(fields), len(set(fields)))
            self.assertEqual(fields[: len(j.pair.FIELDS)], j.pair.FIELDS)
            for cols, members in zip(j.FAMILIES, expected.values(), strict=True):
                self.assertEqual([fields[k] for k in cols], members.split())

    def test_sampler_preserves_originals_and_only_swaps_valid_same_product_values(self):
        x = toy()
        x[::3, ::2] = 255
        before = x.copy()
        for epoch in range(len(j.FAMILIES)):
            i, col, other = j.make_pairs(x, np.random.default_rng(93), epoch)
            again = j.make_pairs(x, np.random.default_rng(93), epoch)
            np.testing.assert_array_equal((i, col, other), again)
            self.assertGreater(len(i), 0)
            self.assertEqual(len(i), len(set(i)))
            np.testing.assert_array_equal(i // 24, other // 24)
            self.assertTrue(np.all(i != other))
            self.assertTrue(np.all(x[i, col] != x[other, col]))
            self.assertTrue(np.all(x[i, col] < j.pair.SIZES[col]))
            self.assertTrue(np.all(x[other, col] < j.pair.SIZES[col]))
            for row, k in zip(i, col, strict=True):
                self.assertIn(k, j.FAMILIES[(row + epoch) % len(j.FAMILIES)])
        np.testing.assert_array_equal(x, before)
        # There is signal between products but none inside any one product.
        x[:] = (np.arange(len(x)) // 24 % 2)[:, None]
        self.assertTrue(all(len(v) == 0 for v in j.make_pairs(x, np.random.default_rng(27), 3)))

    def test_holdout_retains_the_family_of_each_changed_column(self):
        x = toy()
        x[::5, ::3] = 255
        original = x.copy()
        a, b, tags = j.holdout(x, 6)
        self.assertEqual(set(tags), set(range(len(j.FAMILIES))))
        np.testing.assert_array_equal(np.count_nonzero(a != b, axis=1), 1)
        row, k = np.where(a != b)
        self.assertTrue(np.all(np.maximum(a[row, k], b[row, k]) < j.pair.SIZES[k]))
        for label, cols in enumerate(j.FAMILIES):
            self.assertTrue(np.isin(k[tags == label], cols).all())
        np.testing.assert_array_equal(x, original)


class EnergyChecks(unittest.TestCase):
    def setUp(self):
        torch.manual_seed(844)

    def test_unknowns_and_omitted_features_never_enter_adjacent_categories(self):
        for fields in j.FIELDSETS.values():
            sizes, offsets = j.vocabulary(fields)
            x = toy(1)
            x[0] = 255
            x[1] = 0
            x[2, : len(fields)] = sizes - 1
            x[3, : len(fields)] = sizes
            before = x.copy()
            ids = j.encoded(x, fields, "cpu")
            np.testing.assert_array_equal(ids[1].numpy(), offsets)
            np.testing.assert_array_equal(ids[2].numpy(), offsets + sizes - 1)
            self.assertTrue((ids[[0, 3]] == sizes.sum()).all())
            actual = j.onehot(ids, int(sizes.sum()))
            self.assertEqual(actual.shape, (len(x), sizes.sum()))
            self.assertEqual(actual[[0, 3]].sum().item(), 0.0)
            np.testing.assert_array_equal(actual.numpy(), j.pair.onehot(x[:, : len(fields)], sizes))
            np.testing.assert_array_equal(x, before)
            x[0, 1] = -1
            with self.assertRaisesRegex(ValueError, "Invalid index"):
                j.encoded(x, fields, "cpu")

    def test_jitter_masks_identical_context_only(self):
        a = torch.tensor([[0, 3, 7, 9], [2, 3, 7, 9]])
        b = torch.tensor([[0, 4, 7, 9], [1, 3, 7, 9]])
        left, right = j.jitter(a, b, 10, 1)
        self.assertTrue(torch.equal(left != right, a != b))
        self.assertTrue((left[a == b] == 10).all())
        self.assertTrue((right[a == b] == 10).all())
        self.assertTrue(torch.equal(left[a != b], a[a != b]))
        self.assertTrue(torch.equal(right[a != b], b[a != b]))
        x, y = j.jitter(a, b, 10, 0)
        self.assertTrue(torch.equal(x, a) and torch.equal(y, b))

    def test_all_models_give_finite_antisymmetric_scores_including_last_partial_batch(self):
        for name in j.CONFIGS:
            with self.subTest(name=name):
                model, fields, _ = j.make(name, "cpu")
                a = j.encoded(toy(1), fields, "cpu").repeat((86, 1))
                b = a.roll(1, 0)
                gaps = j.differences(model, a, b)
                self.assertEqual(gaps.shape, (len(a),))
                self.assertTrue(np.isfinite(gaps).all())
                self.assertGreater(np.abs(gaps).max(), 0)
                np.testing.assert_allclose(gaps, -j.differences(model, b, a), atol=2e-6)
                np.testing.assert_allclose(j.differences(model, a, a), 0, atol=2e-6)
                with torch.no_grad():
                    model.read.weight.fill_(torch.nan)
                with self.assertRaisesRegex(ValueError, "Invalid score"):
                    j.differences(model, a[:1], b[:1])

    def test_training_increases_the_original_score_against_a_controlled_donor(self):
        x = np.zeros_like(toy(1))
        k = j.FAMILIES[1][0]
        x[1, k] = 1
        reference = x.copy()
        # Isolate the objective sign with a fixed directed comparison.
        directed = tuple(np.array([v]) for v in (0, k, 1))
        for name in j.CONFIGS:
            with (
                self.subTest(name=name),
                patch.object(j, "stop"),
                patch.object(j, "make_pairs", return_value=directed),
                patch.object(j, "jitter", side_effect=lambda a, b, *_: (a, b)),
            ):
                torch.manual_seed(55)
                initial, fields, _ = j.make(name, "cpu")
                a, b = j.encoded(x[:2], fields, "cpu").chunk(2)
                prior = j.differences(initial, a, b)[0]
                checks = []
                trained, seen = j.train(x, 55, name, "cpu", 4, lambda _, e, n: checks.append((e, n)))
                after = j.differences(trained, a, b)[0]
                self.assertEqual((checks, seen), ([(4, 4)], 4))
                self.assertGreater(after, prior)
                self.assertLess(np.logaddexp(0, -after), np.logaddexp(0, -prior))
                for param in trained.parameters():
                    self.assertTrue(torch.isfinite(param).all())
                    self.assertTrue(param.grad is not None and torch.isfinite(param.grad).all())
                np.testing.assert_array_equal(x, reference)


if __name__ == "__main__":
    unittest.main(verbosity=2)
