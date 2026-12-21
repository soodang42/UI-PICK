"""Synthetic rectangle tests. Run python -B -m training.test_menu_visual."""

from copy import deepcopy
from random import Random
import unittest

from training.menu_visual import distance, pressure


def sample(n=4):
    """Artificial grid with touching hit edges and a four-unit ink gap."""
    step = 360 / n
    centers = [(j + .5) * step for j in range(n)]
    return {
        "top": 0, "format": "stack", "extent": 64, "size": 13, "clipped": 0,
        "track": [0, 0, 360, 64, 0], "marker": [centers[0]-26, 7, 52, 50, 12],
        "hits": [[step*j, 6, step, 52] for j in range(n)],
        "words": [[x-18, 36, 36, 14] for x in centers],
        "icons": [[x-10, 12, 20, 20] for x in centers],
    }


class MenuDistance(unittest.TestCase):
    def test_identical_and_nonstructural_changes(self):
        a = sample()
        self.assertEqual(distance(a, deepcopy(a)), 0)
        self.assertEqual(distance(a, dict(a, paint=1, clipped=3)), 0)
        self.assertAlmostEqual(distance(a, dict(a, top=1)), .06)
        self.assertAlmostEqual(distance(a, dict(a, format="inline")), .15)
        self.assertAlmostEqual(distance(a, dict(a, marker=None)), .19)
        self.assertAlmostEqual(distance(a, dict(a, size=17)), .04)

    def test_shape_and_saturated_corners(self):
        for key in ("track", "marker"):
            for j in range(5):
                b = sample()
                b[key][j] += 8
                self.assertGreater(distance(sample(), b), 0)
        x, y = sample(), sample()
        x["marker"][4], y["marker"][4] = 25, 100
        self.assertEqual(distance(x, y), 0)

    def test_pixel_jitter_and_relative_positions(self):
        a, b = sample(), sample()
        for box in [*b["hits"], *b["words"], *b["icons"], b["marker"], b["track"]]:
            box[0] += 1
            box[1] += 1
        jitter = distance(a, b)
        self.assertGreater(jitter, 0)
        self.assertLess(jitter, .005)
        b = sample()
        b["icons"][1][1] -= 6
        self.assertGreater(distance(a, b), jitter)
        b = sample()
        for layer in ("hits", "words", "icons"):
            b[layer][1][0] += 14
        shifted = distance(a, b)
        self.assertGreater(shifted, jitter)
        # Hit center and hit separations have changed. Its contents did not
        # contribute an extra vote merely because the slot moved as a unit.
        for record in (a, b):
            record["words"][1] = record["icons"][1] = None
        self.assertAlmostEqual(distance(a, b), shifted)

    def test_missing_icons_and_single_destination(self):
        a = sample(1)
        b = dict(a, icons=[None], format="text", marker=None)
        self.assertEqual(distance(b, b), 0)
        self.assertGreater(distance(a, b), .4)
        self.assertGreater(distance(a, dict(a, words=[None])), 0)
        self.assertEqual(pressure(b, 360)["overlap"], 0)

    def test_symmetric_bounded(self):
        rng = Random(31)
        for n in range(1, 6):
            for _ in range(20):
                x, y = sample(n), sample(n)
                for a in (x, y):
                    a["top"] = rng.randrange(2)
                    a["format"] = rng.choice(["stack", "inline", "text"])
                    for field in ("hits", "icons", "words"):
                        for i, box in enumerate(a[field]):
                            box[0] += rng.uniform(-100, 100)
                            box[1] += rng.uniform(-20, 20)
                            if field != "hits" and rng.random() < .3:
                                a[field][i] = None
                d = distance(x, y)
                self.assertAlmostEqual(d, distance(y, x))
                self.assertTrue(0 <= d <= 1)


class MenuPressure(unittest.TestCase):
    def test_ink_and_hit_layers(self):
        a = sample()
        self.assertEqual(pressure(a, 360), dict(clip=0, touch=0, overlap=0, overflow=0))
        a["words"][0][1] = 32   # touches its icon
        a["hits"][1][0] -= .03
        self.assertEqual(pressure(a, 360)["overlap"], 0)
        a["words"][0][1] -= 2
        a["hits"][1][0] -= 1
        self.assertEqual(pressure(a, 360)["overlap"], 2)

    def test_scale_touch_and_overflow(self):
        a = sample()
        a["hits"][0][2:] = [44, 44]
        self.assertEqual(pressure(a, 360)["touch"], 0)
        self.assertEqual(pressure(a, 320)["touch"], 1)
        a["clipped"] = 2
        a["icons"][0][0] = -2
        a["marker"][1] = -4
        a["words"][3][0] = 350
        a["track"][3] = 68
        self.assertEqual(pressure(a, 360), dict(clip=2, touch=0, overlap=0, overflow=4))

    def test_bad_input(self):
        for width in (0, -1, float("nan"), float("inf")):
            with self.assertRaises(ValueError):
                pressure(sample(), width)
        with self.assertRaises(ValueError):
            pressure(dict(sample(), clipped=-1), 360)
        for bad in (sample(3), dict(sample(), words=[]), dict(sample(), top=2),
                    dict(sample(), format="other"), dict(sample(), extent=float("nan"))):
            with self.assertRaises(ValueError):
                distance(sample(), bad)


if __name__ == "__main__":
    unittest.main()
