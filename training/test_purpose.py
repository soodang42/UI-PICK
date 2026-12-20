"""Standalone CPU checks for purpose_data and purpose_fit.

Run with python -B -m training.test_purpose. All descriptions, annotations,
metadata and vectors are synthetic. No checkpoints or files are created.
"""

from hashlib import sha256
from io import StringIO
import json
import os
from pathlib import Path
import sys
from types import SimpleNamespace
import unittest
from unittest.mock import patch


def setUpModule():
    global torch, np, data, fit, seq
    if __name__ != "__main__":
        raise unittest.SkipTest("Run separately with python -B -m training.test_purpose")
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
    # Keep the real sequence parser, causal model, batching and evaluation.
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
    from training import purpose_data as data, purpose_fit as fit, sequence_model as seq


class Memory:
    """Read-only dictionary of strings for the CSV and checksum tests."""

    def __init__(self, files, name=""):
        self.files, self.name = files, name

    def __truediv__(self, name):
        return Memory(self.files, name)

    def open(self, **kwargs):
        return StringIO(self.files[self.name])

    def read_bytes(self):
        return self.files[self.name].encode()

    def exists(self):
        return self.name in self.files

    def checksum(self):
        return sha256(self.read_bytes()).hexdigest()


def csv_records(shared=False, broken=None):
    def annotated(i, left):
        return f'{i},"TEXT {left} 700 40 120, BUTTON 200 400 600 900, IMAGE 0 800 150 500"\n'

    head = "screen_id,screen_annotation\n"
    files = {
        "summaries.csv": (
            "screenId,summary\n1,Blue button for Rehearsal!\n1,Blue button for rehearsal\n"
            "1,The icon\n2,Red image for rehearsal\n2,A concert schedule\n"
            "3,Concert schedule\n4,A duplicate layout\n5,Weather forecast\n"
        ),
        "ui_details.csv": "UI Number,App Package Name\n1,one\n2,two\n3,three\n4,four\n5,five\n",
        "train.csv": head + annotated(1, 0),
        "valid.csv": head + annotated(2, 80),
        "test.csv": head + annotated(3, 160) + annotated(4, 0) + annotated(5, 240),
    }
    if shared:
        files["ui_details.csv"] = files["ui_details.csv"].replace("2,two", "2,one")
    directory = Memory(files)
    pins = {k: (directory / (k + ".csv")).checksum() for k in ("train", "valid", "test")}
    meta = (directory / "ui_details.csv").checksum()
    source = directory / "summaries.csv"
    digest = source.checksum()
    if broken:
        files[broken] += "changed"
    with (
        patch.multiple(
            data,
            SOURCE=source,
            SHA=digest,
            LOCAL=directory,
            ROOT=directory,
            DIRECTORY=directory,
            SOURCES=pins,
        ),
        patch.object(data.corpus, "METADATA", meta),
    ):
        return data.records()


def synthetic(lengths):
    n = len(lengths)
    text = np.random.default_rng(81).standard_normal((4 * n, fit.D)).astype(np.float32)
    ids = np.full((n, 5, 2), -1, dtype=np.int32)
    ids[:, (0, 3), :] = np.arange(4 * n).reshape(n, 2, 2)
    app = np.arange(n) // 2
    rect = np.zeros((n, data.CAP, 5), dtype=np.uint8)
    for i, size in enumerate(lengths):
        for j in range(size):
            top, left = divmod(j, seq.QUANTA)
            rect[i, j] = (1 + (j + i) % 10, left, left + 1, top, top + 1)
    return text, ids, app, rect


class Descriptions(unittest.TestCase):
    def test_geometry_and_both_descriptions_disjoint_between_splits(self):
        groups, dictionary = csv_records()
        expected = {
            "train": ["blue button for rehearsal", "rehearsal"],
            "valid": ["a concert schedule", "concert schedule"],
            "test": ["weather forecast", "weather forecast"],
        }
        for i, (part, values) in enumerate(expected.items()):
            [(app, boxes, keys)] = groups[part]
            self.assertEqual(app, i)
            self.assertEqual(len(boxes), 3)
            self.assertEqual(len(keys), 1)
            self.assertEqual([dictionary[k] for k in keys[0]], values)
        self.assertEqual(len(dictionary), 5)

    def test_shared_app_and_modified_sources_fail_closed(self):
        with self.assertRaisesRegex(ValueError, "Shared app"):
            csv_records(shared=True)
        for name, reason in (
            ("summaries.csv", "description source"),
            ("ui_details.csv", "application metadata"),
            ("valid.csv", "annotation file"),
        ):
            with self.subTest(name=name), self.assertRaisesRegex(ValueError, reason):
                csv_records(broken=name)

    def test_reserved_cases_and_incompatible_cache_or_checkpoint(self):
        with patch.object(data, "ROOT", Memory({})), patch.object(data.np, "load") as load:
            for name in ("test", "other"):
                with self.assertRaisesRegex(ValueError, "Reserved"):
                    data.load(name)
            load.assert_not_called()
            load.return_value.__enter__.return_value = {"source": np.array("foreign")}
            with self.assertRaisesRegex(ValueError, "Incorrect source"):
                data.load("train")
        signature = fit.fingerprint()
        with patch.object(data.language, "TOKEN", "revised"):
            self.assertNotEqual(signature, fit.fingerprint())
        checkpoint = Memory(
            {
                "summary.json": json.dumps({"source": signature, "weights": "wrong"}),
                "best.safetensors": "not weights",
            }
        )
        with patch.object(fit, "load_file") as deserialize:
            with self.assertRaisesRegex(ValueError, "Incompatible"):
                fit.load(checkpoint, "cpu")
            deserialize.assert_not_called()

    def test_choice_is_a_single_complete_reference_even_with_gaps(self):
        _, ids, *_ = synthetic([6, 7, 9])
        ids[2, 0] = -1
        draws = np.stack([fit.caption(ids, seed) for seed in range(32)])
        np.testing.assert_array_equal(draws[7], fit.caption(ids, 7))
        for i in range(len(ids)):
            self.assertEqual(set(map(tuple, draws[:, i])), {tuple(v) for v in ids[i] if min(v) >= 0})
        for malformed in ((4, -1), (-1, 5), (-1, -1)):
            ids[2, 3] = malformed
            with self.assertRaisesRegex(ValueError, "Incomplete"):
                fit.caption(ids, 1)

    def test_unique_phrase_center_and_paired_column_selection(self):
        text, ids, *_ = synthetic([3, 3])
        ids[0, 1] = ids[1, 0]
        vectors = torch.as_tensor(text)
        selected = fit.caption(ids, 713)
        for method, column in (("whole", 0), ("short", 1)):
            mean = fit.center(vectors, ids, method)
            torch.testing.assert_close(mean, vectors[column::2].mean(0, keepdim=True))
            torch.testing.assert_close(
                fit.signal(vectors, selected, method, mean), vectors[selected[:, column]] - mean
            )
        self.assertFalse(fit.signal(vectors, selected, "blank", mean).any())
        for invalid in (-1, len(text)):
            bad = selected.copy()
            bad[0, 0] = invalid
            with self.assertRaisesRegex(ValueError, "Missing paired"):
                fit.signal(vectors, bad, "whole", mean)


class PurposeSequence(unittest.TestCase):
    def setUp(self):
        torch.manual_seed(129)

    def test_long_chunk_history_global_counts_and_exactly_one_eos(self):
        lengths = [3, 63, 64, 65, 95, 96]
        raw = synthetic(lengths)
        x, y, steps, _, _, rect, _, indexes, count = fit.batches(raw, "cpu")
        np.testing.assert_array_equal(count, lengths)
        self.assertEqual(len(steps), 11)
        for screen, n in enumerate(lengths):
            target = np.vstack((rect[screen, :n], data.corpus.END))
            history = np.vstack((seq.BOS, target[:-1]))
            cursor = 0
            for row in np.flatnonzero(indexes.numpy() == screen):
                step = int(steps[row])
                start = seq.window_start(cursor)
                np.testing.assert_array_equal(x[row, :step], history[start : start + step])
                self.assertTrue((y[row, : cursor - start] == seq.IGNORE).all())
                self.assertTrue((y[row, step:] == seq.IGNORE).all())
                np.testing.assert_array_equal(
                    y[row, cursor - start : step], target[cursor : start + step]
                )
                cursor = start + step
            self.assertEqual(cursor, n + 1)
            rows = y[indexes == screen, :, 0]
            self.assertEqual(int((rows == 0).sum()), 1)
            self.assertEqual(int((rows > 0).sum()), n)

    def test_signal_ignores_app_coordinates_roles_and_length(self):
        a = synthetic([90, 3])
        b = synthetic([3, 96])
        b[2][:] += 717
        b[3][:, :, 0] = np.where(b[3][:, :, 0] > 0, 13, 0)
        b[3][:, :, 1:3] = [5, 24]
        net = fit.model(16, 1).eval()
        for method in fit.METHODS:
            observations = []
            for raw in (a, b):
                group = fit.batches(raw, "cpu")
                (_, _, flags), _, idx = fit.condition(group, method, net, 803)
                expected = fit.signal(group[6], fit.caption(group[3], 803), method, net.center)
                torch.testing.assert_close(flags, expected[idx])
                observations.append(flags[np.unique(idx, return_index=True)[1]])
            torch.testing.assert_close(*observations)

    def test_causal_role_prediction_never_sees_current_target_or_future(self):
        net = fit.model(16, 1).eval()
        group = fit.batches(synthetic([91]), "cpu")
        (x, y, flags), _, _ = fit.condition(group, "short", net, 37)
        original = net.factors(net.context(x, flags), y)[0]
        # The second chunk includes masked prefix history. The next role
        # must not depend on unseen events beyond that prefix.
        step = 35
        changed = x.clone()
        changed[:, step + 1 :] = 0
        other = net.factors(net.context(changed, flags), torch.zeros_like(y))[0]
        torch.testing.assert_close(original[:, : step + 1], other[:, : step + 1])

    def test_score_averages_screens_before_giving_each_app_one_vote(self):
        group = fit.batches(synthetic([96, 7, 64]), "cpu")
        net = fit.model(16, 1).eval()
        _, values, index = seq.evaluate(net, fit.condition(group, "whole", net, fit.FIXED))
        np.testing.assert_array_equal(index, [0, 1, 2])
        expected = 0.25 * values[0] + 0.25 * values[1] + 0.5 * values[2]
        np.testing.assert_allclose(fit.score(net, group, "whole"), expected)
        with patch.object(seq, "evaluate", return_value=({}, values[:2], index[:2])):
            with self.assertRaisesRegex(ValueError, "Missing validation"):
                fit.score(net, group, "whole")

    def test_reject_holes_wrong_caption_indexes_and_app_overlap(self):
        for slot, index, wrong in ((3, (0, 1, 0), 0), (1, (0, 0, 1), 9)):
            raw = synthetic([5])
            raw[slot][index] = wrong
            with self.assertRaises(ValueError):
                fit.batches(raw, "cpu")
        with (
            patch.object(fit.base, "select_device", return_value="cpu"),
            patch.object(data, "load", side_effect=[synthetic([4]), synthetic([5])]),
            patch.object(fit, "train") as train,
        ):
            with self.assertRaisesRegex(ValueError, "Repeated application"):
                fit.run(SimpleNamespace())
            train.assert_not_called()


if __name__ == "__main__":
    unittest.main(verbosity=2)
