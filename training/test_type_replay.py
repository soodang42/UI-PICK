"""Check geometry bookkeeping with numerical examples. Requires no archives."""

import unittest

from training import type_replay as replay


def piece(i, box, icon=None, ratio=1, px=16):
    return dict(i=i, icon=icon, ratio=ratio, px=px, lines=[box], outside=False)


class TypeReplayTest(unittest.TestCase):
    def test_pair_count_not_line_count(self):
        a = piece(3, [1, 2, 5, 9])
        a["lines"].append([1, 12, 5, 19])
        b = piece(5, [1, 3, 4, 17])
        self.assertEqual(replay.collisions([a, b]), {(5, 3)})
        self.assertEqual(replay.collisions([b, a]), {(3, 5)})

    def test_edge_without_overlap(self):
        a = piece(3, [1, 2, 5, 9])
        for rect in ([4, 2, 5, 10], [2, 7, 5, 10], [2, 9, 5, 10], [2, 12, 4, 15]):
            self.assertEqual(replay.collisions([a, piece(4, rect)]), set())

    def test_include_an_icon(self):
        a = piece(3, [1, 2, 5, 9])
        self.assertEqual(replay.collisions([a, piece(6, [10, 0, 20, 8], [1, 2, 5, 6])]), {(6, 3)})

    def test_distinct_actions(self):
        blocks = [[dict(items=["a"], plane=dict(size=34)), dict(items=[], plane=dict(size=25))]]
        rows = [[piece(0, [1, 1, 5, 8], ratio=0.87), piece(1, [10, 1, 14, 9], ratio=0.65)]]
        stats = replay.counts(blocks, rows)
        self.assertEqual(stats["visible"], 2)
        self.assertEqual(stats["shrink"], 2)
        self.assertNotIn("actionBelow87", stats)
        self.assertEqual(stats["headlineBelow87"], 1)

    def test_no_heldout_replay(self):
        with self.assertRaises(ValueError):
            replay.run("check")


if __name__ == "__main__":
    unittest.main()
