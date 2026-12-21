"""Only synthetic decks and probabilities, with no training dependencies."""

from copy import deepcopy
from math import fsum
from random import Random
from types import SimpleNamespace
import unittest

from training import anchor_cooperate as solver, anchor_decode as greedy, anchor_math as geometry


def sketch(row, art="on"):
    return SimpleNamespace(focus=list(row[:4]), typeBox=[*row[4:6], 32], art=art)


def concentrated(row, intervals=36):
    return [
        [float(i == round(intervals * x)) for i in range(intervals + 1)]
        for x in geometry.observable(row)
    ]


def loss(rows, fields):
    # Independent enumeration of the expected absolute loss at each axis.
    return fsum(
        w * abs(x - i / (len(p) - 1)) / 4
        for row, cloud in zip(rows, fields, strict=True) if cloud is not None
        for x, p in zip(geometry.observable(row), cloud, strict=True)
        for i, w in enumerate(p)
    )


def signature(row):
    return (*row[:7], row[7] + row[9] / 2, row[8], row[9], int(row[8] < row[5]))


class JointSearch(unittest.TestCase):
    row = (10, 20, 300, 140, 30, 80, 200, 40, 184, 120)

    def solve(self, sketches, rows, fields):
        args = sketches, rows, fields
        original = deepcopy(args)
        incumbent = greedy.use(sketches, list(rows), fields, signature)
        result = solver.use(*args, signature)
        self.assertEqual(args, original)
        self.assertLessEqual(loss(result, fields), loss(incumbent, fields) + 1e-11)
        self.assertEqual([r[:6] for r in rows], [r[:6] for r in result])
        for i, (a, b) in enumerate(zip(rows, result, strict=True)):
            if fields[i] is None or (sketches[i].art or "").strip().lower() in ("", "없음", "none"):
                self.assertEqual(a, b)
            if a != b:
                self.assertEqual(geometry.proposal(a, 32, geometry.observable(b)), b)
        for n in range(1, len(rows) + 1):
            if n % 3 == 0 or n == len(rows):
                before = geometry.diversity(sketches[:n], rows[:n], signature)
                after = geometry.diversity(sketches[:n], result[:n], signature)
                for x, y in zip(before, after, strict=True):
                    self.assertGreaterEqual(y, x)
        return result, incumbent

    def test_atomic_pair(self):
        # Both partial moves collapse one distance to zero, but the complete
        # exchange preserves every statistic and satisfies both distributions.
        rows = [self.row, (*self.row[:8], 274, 120)]
        sketches = list(map(sketch, rows))
        fields = [concentrated(row) for row in rows[::-1]]
        for i in (0, 1):
            alone = rows.copy()
            alone[i] = rows[1 - i]
            self.assertLess(
                geometry.diversity(sketches, alone, signature)[0],
                geometry.diversity(sketches, rows, signature)[0],
            )
        result, incumbent = self.solve(sketches, rows, fields)
        self.assertEqual(incumbent, rows)
        self.assertEqual(result, rows[::-1])
        self.assertLess(loss(result, fields), loss(incumbent, fields))

    def test_four_axes_at_once(self):
        # Each individual improvement falls below greedy's per-axis threshold.
        goal = (*self.row[:6], 202, 41, 190, 126)
        fields = [concentrated(goal, 180)]
        result, incumbent = self.solve([sketch(self.row)], (self.row,), fields)
        self.assertEqual(incumbent, [self.row])
        self.assertEqual(result, [goal])
        self.assertTrue(all(x != y for x, y in zip(
            geometry.observable(self.row), geometry.observable(goal), strict=True
        )))

    def test_prefix_floor_with_unscored_visible_neighbours(self):
        rows = [(*self.row[:8], y, 120) for y in (220, 300, 380, 400, 420, 440)]
        sketches = list(map(sketch, rows))
        risk = concentrated((*self.row[:8], 278, 120), 540)
        result, _ = self.solve(sketches, rows, [None, risk, None, None, None, None])
        self.assertEqual(result, rows)

    def test_rejections(self):
        impossible = (*self.row[:6], 310, 48, 78, 180)
        fields = [concentrated(impossible)]
        result, _ = self.solve([sketch(self.row)], [self.row], fields)
        self.assertNotEqual(result, [self.row])
        self.assertGreaterEqual(result[0][8], self.row[5] + 32 + 12)
        late = (*self.row[:4], 245, *self.row[5:])
        self.assertEqual(self.solve([sketch(late)], [late], fields)[0], [late])
        self.assertEqual(solver.use([], [], [], signature), [])
        with self.assertRaises(ValueError):
            solver.use([sketch(self.row)], [], fields, signature)

    def test_inactive_and_duplicates(self):
        rows = [self.row] * 9
        sketches = [sketch(self.row, a) for a in [None, "", "  ", "없음", "None", "a", "b", "c", "d"]]
        fields = [concentrated((*self.row[:8], i * 15 + 184, 120)) for i in range(9)]
        fields[5] = None
        result, _ = self.solve(sketches, rows, fields)
        self.assertEqual(result[:6], rows[:6])
        self.assertNotEqual(result[6:], rows[6:])

    def test_repeated_random_decks(self):
        rng = Random(688)
        for n in (1, 3, 6, 8, 9, 10):
            rows, fields = [], []
            for _ in range(n):
                rows.append((
                    rng.randint(0, 30), rng.randint(5, 100), rng.randint(120, 300), 165,
                    rng.randint(12, 45), 90, rng.randint(100, 280),
                    rng.randint(18, 100), rng.randint(180, 465), rng.randint(80, 222),
                ))
                field = []
                for _ in range(4):
                    p = [rng.random() ** 4 for _ in range(32)]
                    field.append([v / sum(p) for v in p])
                fields.append(field)
            sketches = list(map(sketch, rows))
            result, _ = self.solve(sketches, rows, fields)
            self.assertEqual(result, solver.use(sketches, rows, fields, signature))


if __name__ == "__main__":
    unittest.main()
