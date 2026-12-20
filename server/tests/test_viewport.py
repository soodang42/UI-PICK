"""Geometry regressions from long, AI-planned home screens."""
from copy import deepcopy
import unittest

from server.viewport import fit


def layer(y, h, *, size=16, x=20, w=320, to=False, photo=None, fill="none"):
    return dict(label="시작", items=["다음"] if to else [],
                plane=dict(x=x, y=y, w=w, h=h, size=size, photo=photo, fill=fill))


def button(y, h=54):
    return layer(y, h, to=True, fill="#246644")


def image(y, h):
    return layer(y, h, size=0, photo="art1")


def bounds(b):
    p = b["plane"]
    return p["y"], p["y"] + p["h"]


class ViewportTests(unittest.TestCase):
    def test_long_stack_with_caption_below_button(self):
        blocks = [image(116, 337), layer(8, 40), layer(72, 24), layer(465, 28),
                  layer(498, 22), button(546, 56), layer(620, 24)]
        before = deepcopy(blocks)
        out = fit(blocks)
        self.assertEqual(blocks, before)
        self.assertEqual(bounds(out[5]), (472, 528))
        self.assertEqual(bounds(out[6]), (546, 570))
        self.assertGreaterEqual(out[0]["plane"]["h"], 280)
        for a, b in zip([1, 2, 0, 3, 4], [2, 0, 3, 4, 5]):
            self.assertLess(bounds(out[a])[1], bounds(out[b])[0])

    def test_keep_intentional_overlaps_and_aligned_columns(self):
        blocks = [image(31, 356), layer(0, 72), layer(82, 24), layer(437, 65),
                  layer(510, 22, w=126), layer(510, 22, x=166, w=128), button(548)]
        out = fit(blocks)
        self.assertEqual(bounds(out[-1]), (474, 528))
        self.assertEqual(out[1:3], blocks[1:3])
        self.assertEqual(out[0]["plane"]["y"], 31)
        self.assertEqual(bounds(out[4]), bounds(out[5]))
        self.assertEqual(bounds(out[4])[0] - bounds(out[3])[1], 8)
        self.assertEqual(out[3]["plane"]["h"], 65)

    def test_remove_gap_before_cropping(self):
        blocks = [layer(0, 650, x=0, w=360, size=0, fill="#ffffff"),
                  image(30, 303), layer(401, 87), button(504)]
        out = fit(blocks)
        self.assertEqual(out[:2], blocks[:2])
        self.assertEqual(bounds(out[3]), (474, 528))

    def test_leave_long_or_unsafe_edits_untouched(self):
        for blocks in ([image(0, 470), button(482)],
                       [image(0, 470), button(494), layer(752, 28)],
                       [image(0, 470), layer(452, 34), button(494)],
                       [image(0, 440), layer(520, 42)],
                       [image(0, 470), button(471), button(556)],
                       [layer(0, 494), button(497)]):
            self.assertIs(fit(blocks), blocks)
