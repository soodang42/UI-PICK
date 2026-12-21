"""Synthetic checks only. Run python -B -m training.test_lattice_rhythm."""

import unittest

import numpy as np
from training.lattice_rhythm import COLUMNS, evaluate


def _list(tops, height=4):
    return [(3, 2, 12, t, t + height) for t in tops]


def _one(items):
    return dict(zip(COLUMNS, evaluate(np.array([items]))[0], strict=True))


class Rhythm(unittest.TestCase):
    def test_regular_and_transposed(self):
        vertical = _list(range(0, 35, 7))
        horizontal = [(4, t, b, l, r) for _, l, r, t, b in vertical]
        for rows, axis, other in ((vertical, "vertical", "horizontal"),
                                  (horizontal, "horizontal", "vertical")):
            m = _one(rows)
            self.assertEqual(m["repeatedShare"], 1)
            self.assertEqual(m[axis + "Triples"], 3)
            for field in ("Present", "Coverage", "Exact", "Even", "CenterEven",
                          "SpanEven", "CrossEven"):
                self.assertEqual(m[axis + field], 1)
            for field in ("GapError", "Overlap", "Irregular"):
                self.assertEqual(m[axis + field], 0)
            self.assertTrue(all(not v for k, v in m.items() if k.startswith(other)))

    def test_any_anchor_and_half_cell_precision(self):
        for widths in ([(1, 8), (1, 13), (1, 9)], [(5, 12), (1, 12), (7, 12)],
                       [(5, 16), (6, 15), (3, 18)]):
            m = _one([(3, a, b, 8*i, 8*i+4) for i, (a, b) in enumerate(widths)])
            self.assertEqual(m["verticalExact"], 1)
            self.assertEqual(m["verticalCrossEven"], 0)
        # Center lines of 10, 10.5, 10 become equal if prematurely rounded.
        shifted = [(3, 5, 15, 0, 4), (3, 7, 14, 8, 12), (3, 3, 17, 16, 20)]
        self.assertEqual(_one(shifted)["verticalPresent"], 0)

    def test_gap_boundaries(self):
        for tops, expected in (
            ([0, 4, 8], (1, 1, 0, 0, 0)),
            ([0, 7, 15], (0, 1, 0, 0, 1)),
            ([0, 5, 14], (0, 0, 1, 0, 4)),
            ([0, 3, 6], (0, 0, 0, 1, 0)),
            ([0, 0, 7], (0, 0, 0, 1, 7)),
        ):
            m = _one(_list(tops))
            keys = ("Exact", "Even", "Irregular", "Overlap", "GapError")
            self.assertEqual(tuple(m["vertical" + k] for k in keys), expected, tops)
        self.assertEqual(_one(_list([0, 0, 0]))["verticalPresent"], 0)

    def test_spacing_pitch_and_size_are_distinct(self):
        for start, even, pitch in [(13, 0, 1), (15, 1, 0)]:
            m = _one(_list([1, 8]) + _list([start], height=8))
            self.assertEqual(m["verticalEven"], even)
            self.assertEqual(m["verticalCenterEven"], pitch)
            self.assertEqual(m["verticalSpanEven"], 0)

    def test_prefer_local_neighbors_over_better_spacing(self):
        # The common right edge would skip rows 2 and 4 for a perfect vote.
        items = [(3, 1, r, t, t+3) for t, r in zip([0, 6, 12, 21, 24], [8, 13, 8, 12, 8])]
        m = _one(items)
        self.assertEqual(m["verticalTriples"], 3)
        self.assertEqual(m["verticalExact"], 1/3)
        self.assertEqual(m["verticalGapError"], 3)

    def test_independent_roles_and_screens(self):
        items = _list([0, 6, 12]) + [(4, 2, 12, y, y+3) for y in (1, 5, 20)]
        m = _one(items + [(13, 2, 12, 42, 48)])
        self.assertEqual(m["repeatedShare"], 6/7)
        self.assertEqual(m["verticalCoverage"], 6/7)
        self.assertEqual(m["verticalEven"], 0.5)
        self.assertEqual(m["verticalIrregular"], 0.5)
        # Each screen has two or fewer items per role.
        batch = np.array([items[::2], items[1::2]])
        self.assertFalse(evaluate(batch).any())

    def test_padding_permutation_unsigned_and_chunking(self):
        grid = [(4, x, x+4, y, y+5) for x in (0, 4, 10) for y in (0, 8, 11)]
        grid += grid[:2]
        rng = np.random.default_rng(87)
        rows = np.array([grid, grid[::-1]], dtype=np.uint8)
        expected = evaluate(rows[:1])
        rows = np.tile(rows, (1025, 1, 1))
        order = np.argsort(rng.random(rows.shape[:2]), axis=1)
        rows = np.take_along_axis(rows, order[..., None], axis=1)
        rows = np.pad(rows, ((0, 0), (0, 100), (0, 0)))
        rows[:, :, 1:][rows[:, :, 0] == 0] = 255
        rows = rows[:, ::-1]
        result = evaluate(rows)
        np.testing.assert_array_equal(result, np.repeat(expected, len(rows), axis=0))
        for axis in ("vertical", "horizontal"):
            def column(field):
                return result[:, COLUMNS.index(axis + field)]
            np.testing.assert_allclose(column("Even") + column("Irregular") +
                                       column("Overlap"), column("Present"))

    def test_empty_and_invalid_inputs(self):
        self.assertEqual(len(set(COLUMNS)), len(COLUMNS))
        for n, w in ((0, 0), (3, 0), (2, 4)):
            a = evaluate(np.zeros((n, w, 5), dtype=int))
            self.assertEqual(a.shape, (n, len(COLUMNS)))
            self.assertFalse(a.any())
        for bad in (np.zeros((1, 2, 5)), np.zeros((0, 6), int), [[[14, 0, 3, 0, 1]]],
                    [[[1, 0, 49, 0, 1]]], [[[1, 2, 2, 0, 1]]], [[[1, 1, 2, 3, -1]]],
                    np.array([[[1, 0, 2**64-1, 0, 1]]], dtype=np.uint64)):
            with self.assertRaises(ValueError):
                evaluate(bad)


if __name__ == "__main__":
    unittest.main()
