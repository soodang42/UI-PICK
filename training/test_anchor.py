"""Synthetic CPU checks for title and action placement. No data or saved models."""

from copy import deepcopy
from itertools import combinations
from math import dist
from statistics import median
from types import SimpleNamespace
import unittest

from training import anchor_choices as partial, anchor_decode as decode
from training import anchor_math as geometry, anchor_steps as bounded

if __name__ == "__main__":
    from training import anchor_train as fit, anchor_field as field
    from training.anchor_train import torch


def sketch(row, art="eligible"):
    return SimpleNamespace(focus=list(row[:4]), typeBox=[*row[4:6], 32], art=art)


@unittest.skipUnless(__name__ == "__main__", "Requires optional training environment")
class Portability(unittest.TestCase):
    def setUp(self):
        torch.set_num_threads(1)
        torch.manual_seed(141)
        self.rows = torch.tensor(
            [[8, 20, 230, 216, 8, 35, 36], [28, 80, 150, 200, 200, 20, 44],
             [0, 0, 360, 360, 40, 380, 24], [40, 44, 128, 180, 168, 224, 62]],
            dtype=torch.float64,
        )
        self.mean = torch.linspace(-0.3, 0.3, 21, dtype=torch.float64)
        self.sd = torch.linspace(0.02, 0.8, 21, dtype=torch.float64)
        self.x = ((fit.encode(self.rows) - self.mean) / self.sd).clamp(-4, 4).float()

    def export(self, models):
        return dict(mean=self.mean.tolist(), sd=self.sd.tolist(),
                    runs=[fit.vectorize(p) for p in models], bins=field.BINS)

    def test_point_and_energy(self):
        vectors = [geometry.vector(x[:4], x[4:]) for x in self.rows.tolist()]
        torch.testing.assert_close(torch.tensor(vectors).double(), fit.encode(self.rows))
        with torch.inference_mode():
            for mode in ("point", "energy", "robust"):
                nets = [fit.Cloud(mode).eval() for _ in range(3)]
                model = self.export(nets)
                got = torch.tensor([
                    geometry.predict(row[:4], row[4:], model) for row in self.rows.tolist()
                ])
                expected = torch.cat([net(self.x) for net in nets], dim=1)
                self.assertEqual(got.shape, (4, 3 if mode == "point" else 24, 4))
                torch.testing.assert_close(got, expected, atol=2e-6, rtol=0)

    def test_averaged_probabilities(self):
        with torch.inference_mode():
            nets = [field.Net().eval() for _ in range(3)]
            model = self.export(nets)
            expected = torch.stack([net(self.x).softmax(-1) for net in nets]).mean(0)
            rows = [SimpleNamespace(focus=x[:4], typeBox=x[4:]) for x in self.rows.tolist()]
            got = torch.tensor([decode.probabilities(s, model) for s in rows])
            torch.testing.assert_close(got, expected, atol=2e-7, rtol=0)
            torch.testing.assert_close(got.sum(-1), torch.ones(4, 4))
            self.assertTrue((got >= 0).all())

    def test_label_edges_and_cumulative_loss(self):
        x = torch.tensor([[-0.2, 0, 1, 1.2], [0.5, 1 / 31, 7.25 / 31, 30.75 / 31]],
                         dtype=torch.float64)
        y = field.label(x)
        expected = torch.zeros(2, 4, 32, dtype=x.dtype)
        expected[0, :2, 0] = expected[0, 2:, -1] = 1
        expected[1, 0, 15:17] = 0.5
        expected[1, 1, 1] = 1
        expected[1, 2, 7:9] = torch.tensor([0.75, 0.25])
        expected[1, 3, 30:] = torch.tensor([0.25, 0.75])
        torch.testing.assert_close(y, expected)
        logits = torch.randn_like(y)
        p = logits.softmax(-1)
        crps = ((p.cumsum(-1) - y.cumsum(-1)) ** 2).mean((1, 2))
        ce = -(y * p.log()).sum(-1).mean(1)
        torch.testing.assert_close(field.loss(logits, y), 0.15 * ce + 6 * crps)


class Search(unittest.TestCase):
    row = (12, 10, 312, 160, 32, 108, 152, 48, 340, 120)

    def test_expected_absolute_error_against_enumeration(self):
        n = 31
        p = [[float(i == k) for i in range(n + 1)] for k in (0, n)]
        p += [[1 / (n + 1)] * (n + 1), [(i + 1) / 528 for i in range(n + 1)]]
        curves = decode.expected(p)
        for v in [j / n for j in range(n + 1)] + [0.017, 0.5, 0.936]:
            point = (v, 1 - v, v / 2, 1 - v / 3)
            total = 0
            for x, prob, curve in zip(point, p, curves, strict=True):
                direct = sum(w * abs(x - i / n) for i, w in enumerate(prob))
                self.assertAlmostEqual(decode.error(x, curve), direct, places=12)
                total += direct
            self.assertAlmostEqual(decode.cost(point, curves), total / 4, places=12)

    def test_partial_move_avoids_collision(self):
        row, s = self.row, sketch(self.row)
        goal = geometry.observable((*row[:6], 232, 48, 100, 120))
        self.assertIsNone(geometry.proposal(row, 32, goal))
        # The full proposal obscures the title. Changing only the width
        # remains feasible. The half-step can also move the button safely.
        split = partial.use([s], [row], [[goal]], tuple)
        steps = bounded.use([s], [row], [[goal]], tuple)
        self.assertEqual(split[0], (*row[:6], 232, 48, 340, 120))
        self.assertEqual(steps[0], (*row[:6], 192, 48, 220, 120))
        self.assertIsNone(geometry.proposal((*row[:4], 239, *row[5:]), 32, goal))

    def test_frozen_rows_and_empty_inputs(self):
        goal = (0.8, 0.6, 0.75, 0.5)
        fields = [[float(j == round(x * 31)) for j in range(32)] for x in goal]
        for method, prediction, absent in (
            (partial, [goal], []), (bounded, [goal], []), (decode, fields, None)
        ):
            for art in (None, "", "  NONE ", "없음"):
                rows = [self.row]
                self.assertEqual(method.use([sketch(self.row, art)], rows, [prediction], tuple), rows)
            self.assertEqual(method.use([sketch(self.row)], rows, [absent], tuple), rows)
            self.assertEqual(method.use([], [], [], tuple), [])
            with self.assertRaises(ValueError):
                method.use([], rows, [prediction], tuple)

    def test_reordering_predictions_cannot_change_selection(self):
        row = self.row
        inputs = [(0.7, 0.5, 0.6, 0.5), (0.4, 0.6, 0.7, 0.4), (0.6, 0.4, 0.8, 0.3)]
        for method in (partial, bounded):
            args = ([sketch(row)], [row])
            out = method.use(*args, [inputs], tuple)
            self.assertNotEqual(out, [row])
            self.assertEqual(out, method.use(*args, [inputs[::-1]], tuple))
            unchanged = [[geometry.observable(row)]]
            self.assertEqual(method.use(*args, unchanged, tuple), [row])

    def test_first_three_cannot_collapse_even_when_full_deck_is_safe(self):
        # Moving 300 to 278 would shrink the first three's minimum gap
        # from 80 to 58. On the full deck the minimum and median both hold.
        rows = [(*self.row[:8], y, 120) for y in (220, 300, 380, 400, 420, 440)]
        sketches = [sketch(r) for r in rows]
        target = (*rows[1][:8], 278, 120)
        altered = rows.copy()
        altered[1] = target
        original = geometry.diversity(sketches, rows, tuple)
        proposed = geometry.diversity(sketches, altered, tuple)
        self.assertTrue(all(b >= a for a, b in zip(original, proposed, strict=True)))
        for method in (partial, bounded):
            clouds = [[], [geometry.observable(target)], [], [], [], []]
            self.assertEqual(method.use(sketches, rows, clouds, tuple), rows)

    def test_prefix_diversity_and_fixed_origins(self):
        # Each proposal tries to put the buttons in one place. The first
        # moves outward, so the guard should also allow a real improvement.
        rows = [(*self.row[:8], 230 + i * 22, 120) for i in range(9)]
        sketches = [sketch(r) for r in rows]
        points = [geometry.observable((*r[:8], 164 if not i else 296, 120))
                  for i, r in enumerate(rows)]
        clouds = [[q] for q in points]
        fields = [[[float(j == round(x * 31)) for j in range(32)] for x in q] for q in points]

        def distances(deck, transform):
            values = [transform(r) for r in deck]
            gaps = [dist(a, b) for a, b in combinations(values, 2)]
            return min(gaps), median(gaps), len(set(values))

        for method, supplied in ((partial, clouds), (bounded, clouds), (decode, fields)):
            for count in (8, 9):
                args = (sketches[:count], rows[:count], supplied[:count])
                before = deepcopy(args)
                out = method.use(*args, tuple)
                self.assertEqual(args, before)
                self.assertEqual(out, method.use(*args, tuple))
                self.assertEqual([v[:6] for v in out], [v[:6] for v in rows[:count]])
                self.assertNotEqual(out, rows[:count])
                for end in (3, 6, count):
                    for transform in (tuple, geometry.observable, lambda r: geometry.observable(r)[1:]):
                        prior = distances(rows[:end], transform)
                        after = distances(out[:end], transform)
                        for x, y in zip(after, prior, strict=True):
                            self.assertGreaterEqual(x, y)


if __name__ == "__main__":
    unittest.main()
