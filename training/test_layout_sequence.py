"""Synthetic CPU checks. Run alone with python -B -m training.test_layout_sequence.

Discovery must not import torch, initialize devices or alter other suites' settings.
No annotations, saved weights, evaluation sets or generated screens are used.
"""

import math
import os
from pathlib import Path
import sys
import unittest
from types import SimpleNamespace
from unittest.mock import patch


def setUpModule():
    global m, inv, audit, fit, np, torch, d
    if __name__ != "__main__":
        raise unittest.SkipTest("Standalone only: python -B -m training.test_layout_sequence")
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
    # Omit unrelated image encoders and background training infrastructure.
    # All six modules under test, including their loss/metric functions, are real.
    sys.modules.update(
        {
            "training.interface_features": SimpleNamespace(),
            "training.visual_encoder": SimpleNamespace(LOCAL=deps, np=np),
            "training.appearance_mobile": SimpleNamespace(METADATA=None),
            "training.night_train": SimpleNamespace(awake=None),
        }
    )
    from training import sequence_data as d, sequence_model as m, sequence_audit as audit
    from training import inventory_model as inv, inventory_fit as fit


def raw(*screens):
    """Each screen is a list of role numbers, without its terminating event."""
    tokens = []
    offsets = [0]
    for roles in screens:
        for i, role in enumerate(roles):
            top, left = divmod(i, d.QUANTA)
            tokens.append((role, left, left + 1, top, top + 1))
        tokens.append(d.END)
        offsets.append(len(tokens))
    flags = np.zeros((len(screens), len(d.CONTROL)), np.uint8)
    flags[:, 0] = 1
    return (
        np.array(tokens, np.uint8),
        np.array(offsets),
        flags,
        np.zeros(len(screens), np.int8),
        np.arange(len(screens)),
    )


def zeroed(net):
    for parameter in net.parameters():
        parameter.zero_()
    return net.eval()


class LayoutSequence(unittest.TestCase):
    def setUp(self):
        torch.manual_seed(12059)
        self.small = dict(width=16, layers=2, drop=0.0)

    def test_transitive_app_and_layout_groups_do_not_cross_splits(self):
        apps = [1, 1, 2, 2] + list(range(3, 100))
        layouts = [(10,), (11,), (11,), (12,)] + [(i,) for i in range(13, 110)]
        groups = d.connected(apps, layouts)
        self.assertEqual(len(set(groups[:4])), 1)
        split = d.assign(groups)
        self.assertEqual(set(split), {0, 1, 2})
        for values in (apps, layouts, groups):
            owners = {}
            for key, group in zip(values, split):
                self.assertEqual(owners.setdefault(key, group), group)

    def test_every_target_once_with_exact_prefix_and_remaining_counts(self):
        self.assertEqual([m.window_start(i) for i in (0, 63, 64, 95, 96)], [0, 0, 32, 32, 64])
        screens = [[1 + i % 8 for i in range(n)] for n in (3, 63, 64, 65, 95, 96, 129, 221)]
        sample = raw(*screens)
        sample[3][3] = 1
        (x, y, _, left, totals), sizes, ids = inv.batchset(sample, 0, "cpu")
        self.assertNotIn(3, ids)
        for i, roles in enumerate(screens):
            if i == 3:
                continue
            target = sample[0][sample[1][i] : sample[1][i + 1]]
            history = np.vstack([m.BOS, target[:-1]])
            cursor = 0
            for row in np.flatnonzero(ids == i):
                length = sizes[row]
                self.assertTrue((y[row, length:] == m.IGNORE).all())
                np.testing.assert_array_equal(totals[row], np.bincount(roles, minlength=d.DIM))
                for j in range(length):
                    if y[row, j, 0] == m.IGNORE:
                        self.assertTrue((y[row, j] == m.IGNORE).all())
                        continue
                    start = m.window_start(cursor)
                    np.testing.assert_array_equal(x[row, : j + 1], history[start : cursor + 1])
                    np.testing.assert_array_equal(y[row, j], target[cursor])
                    np.testing.assert_array_equal(
                        left[row, j], np.bincount(roles[cursor:], minlength=d.DIM)
                    )
                    cursor += 1
            self.assertEqual(cursor, len(roles) + 1)

    def test_attention_and_relative_anchors_cannot_see_future(self):
        (x, y, flags, left, total), _, _ = inv.batchset(raw([1, 4, 5, 7, 3, 1, 1]), 0, "cpu")
        x, y, left = x[:, :8], y[:, :8], left[:, :8]
        y[0, 1, 1:] = x[0, 2, 1:] = torch.tensor([1, 3, 0, 3])
        for net in (m.Decoder(**self.small), inv.Planner(**self.small)):
            net.eval()

            def heads(hist, rem, truth):
                if isinstance(net, inv.Planner):
                    state = net.prefix(hist, flags, rem, total)
                    return net.factors_all(state, hist, truth, rem)
                return net.factors(net.context(hist, flags), truth)

            reference = heads(x, left, y)
            for n in (1, 3, 6):
                # Truncation also checks the BOS row with no valid copy anchor.
                short = heads(x[:, :n], left[:, :n], y[:, :n])
                for expected, observed in zip(reference, short):
                    torch.testing.assert_close(observed, expected[:, :n], atol=3e-6, rtol=1e-5)
            # The next field may depend only on earlier fields, never itself.
            for k, replacement in enumerate((5, 0, 4, 1, 2)):
                other = y.clone()
                other[0, 1, k] = replacement
                changed = heads(x, left, other)
                for head in range(k + 1):
                    torch.testing.assert_close(changed[head], reference[head], rtol=0, atol=0)
                if k < 4:
                    self.assertFalse(torch.equal(changed[k + 1][:, 1], reference[k + 1][:, 1]))

    def test_count_prior_hides_future_and_includes_geometric_tail(self):
        net = inv.Prior(width=16, cut=3).eval()
        cue = torch.zeros(2, len(d.CONTROL))
        histogram = torch.zeros(2, d.DIM, dtype=torch.long)
        histogram[:, 5] = torch.tensor([3, 7])
        with patch.object(net.head, "forward", wraps=net.head.forward) as trace:
            net(cue, histogram)
            # The count for role 5 can alter logits for role 6, never for 5 or earlier.
            for call in trace.call_args_list[:5]:
                first, second = call.args[0].unbind(0)
                torch.testing.assert_close(first, second, atol=1e-6, rtol=1e-5)
            first, second = trace.call_args_list[5].args[0].unbind(0)
            self.assertFalse(torch.allclose(first, second))
        nll = zeroed(net)(cue, histogram)
        # Equal mass on 0, 1, 2, 3+. For 3+ a fair geometric draw adds 0 or 4.
        np.testing.assert_allclose(nll[:, 4], [math.log(8), math.log(128)], atol=1e-6)
        np.testing.assert_allclose(nll[:, 0], math.log(4), atol=1e-6)

    def test_incremental_relative_distribution_equals_teacher_prefix(self):
        (x, y, flags, left, total), _, _ = inv.batchset(raw([1, 5, 4, 7] * 17), 0, "cpu")
        net = inv.Planner(**self.small).eval()
        h = net.prefix(x, flags, left, total)
        full = net.factors_all(h, x, y, left)
        for row, length in ((0, 1), (0, 64), (1, 33), (1, 36)):
            sl = slice(row, row + 1)
            hist = x[sl, :length]
            prefix = net.prefix(hist, flags[sl], left[sl, :length], total[sl])
            z, keys = prefix[:, -1:], net.memory(prefix)
            for k in range(1, 5):
                z = z + net.next[k - 1](y[sl, length - 1 : length, k - 1])
                incremental = net.select_coord(z, hist, keys, k)
                torch.testing.assert_close(
                    incremental, full[k][sl, length - 1 : length], atol=3e-6, rtol=1e-5
                )

    def test_action_ablation_is_same_network_with_zero_flags(self):
        data = m.dataset(raw([4, 7, 1, 1]), 0, "cpu")
        (x, y, flags), sizes, ids = data
        net = m.Decoder(**self.small).eval()
        blank = torch.zeros_like(flags)
        self.assertFalse(torch.equal(net.context(x, flags)[:, 0], net.context(x, blank)[:, 0]))
        masked = m.evaluate(net, data, mask=True)[1]
        expected = m.evaluate(net, ((x, y, blank), sizes, ids))[1]
        np.testing.assert_array_equal(masked, expected)
        net.condition = False
        np.testing.assert_array_equal(m.evaluate(net, data)[1], expected)

    def test_metrics_weight_screens_once_and_exclude_end_from_boxes(self):
        sample = raw([1, 4, 1], [1] * 96)
        net = zeroed(m.Decoder(**self.small))
        report, metrics, _ = m.evaluate(net, m.dataset(sample, 0, "cpu"))
        # All predictions tie at zero. Only EOS and the first unit box match.
        for row, length in zip(metrics, [3, 96]):
            np.testing.assert_allclose(
                row,
                [math.log(d.DIM), math.log(d.QUANTA + 1), 1 / (length + 1), 1 / length, 1 / length],
                atol=1e-6,
            )
        self.assertAlmostEqual(report["boxIoU"], (1 / 3 + 1 / 96) / 2, places=6)
        planner = zeroed(inv.Planner(relative=False, **self.small))
        scores, _, counts = fit.evaluate(planner, inv.batchset(sample, 0, "cpu"))
        np.testing.assert_array_equal(counts[:, 1], [2, 0])
        self.assertAlmostEqual(scores["roleNll"], math.log(2), places=6)
        self.assertEqual(scores["choiceRate"], 0.5)
        self.assertEqual(scores["boxIoU"], report["boxIoU"])

    def test_first_occurrence_is_screen_wide_after_context_rollover(self):
        sample = raw([4, 5, 7] + [1] * 61 + [4] + [1] * 65 + [7])
        stats = audit.out_of_context(m.Decoder(**self.small).eval(), m.dataset(sample, 0, "cpu"))
        self.assertEqual(stats["firstOccurrence"]["n"], 4)
        self.assertEqual(stats["firstElement"]["n"], 1)
        self.assertEqual(stats["repeat"]["n"], 127)

    def test_both_sampling_loops_roll_over_and_report_censoring(self):
        flags = torch.zeros(1, len(d.CONTROL))
        decoder = zeroed(m.Decoder(**self.small))
        decoder.readout[0][-1].bias[1] = 1000.0  # force a non-EOS role
        expected = list(range(1, 65)) + list(range(33, 65)) + [33, 34]
        with patch.object(decoder, "context", wraps=decoder.context) as trace:
            sampled, censored = audit.sample(decoder, flags, "cpu", 1.0, guard=98)
            self.assertEqual([call.args[0].size(1) for call in trace.call_args_list], expected)
            self.assertEqual((len(sampled[0]), censored), (98, 1))
        planner = inv.Planner(**self.small).eval()
        required = torch.zeros(3, d.DIM, dtype=torch.long)
        required[:, 1] = torch.tensor([2, 98, 99])
        required[0, 4] = 2
        with patch.object(planner, "prefix", wraps=planner.prefix) as trace:
            rows, censored = inv.generate(planner, flags.expand(3, -1), required, guard=98)
            self.assertEqual([call.args[0].size(1) for call in trace.call_args_list], expected)
        self.assertEqual([len(row) for row in rows], [4, 98, 98])
        self.assertEqual(censored, 1)
        self.assertEqual(fit.count_errors(rows, required.numpy()), censored)
        for row in rows:
            for _, l, r, t, b in row:
                self.assertTrue(0 <= l < r <= d.QUANTA and 0 <= t < b <= d.QUANTA)


if __name__ == "__main__":
    unittest.main(verbosity=2)
