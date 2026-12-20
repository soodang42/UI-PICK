"""Synthetic CPU checks. Run alone with python -B -m training.test_reading_distance.

Exercise the training projection and live selector with invented measurements
and no browser, application examples, saved coefficients or model files.
"""

from itertools import combinations
import os
from pathlib import Path
import sys
from types import SimpleNamespace
import unittest
from unittest.mock import patch


def setUpModule():
    global np, d, fit, review, selector, energy
    if __name__ != "__main__":
        raise unittest.SkipTest("Standalone only: python -B -m training.test_reading_distance")
    for key in ("OMP_NUM_THREADS", "MKL_NUM_THREADS", "OPENBLAS_NUM_THREADS", "NUMEXPR_NUM_THREADS"):
        os.environ[key] = "1"
    import numpy as np

    vocabulary = dict(
        bar=("plain", "island", "inverse", "line"),
        active=("pill", "line", "block"),
        button=("tint", "ink", "solid", "outline"),
    )
    sys.modules.update(
        {
            "training.night_train": SimpleNamespace(OUT=Path("synthetic"), sources=None),
            "server.atelier_online": SimpleNamespace(VALUES=vocabulary, BASE="test"),
            "server.atelier": SimpleNamespace(),
            "server.study_prior": SimpleNamespace(),
            "server.atelier_release": SimpleNamespace(),
            "server.design_learning": SimpleNamespace(CURRENT=None),
        }
    )
    with patch.object(Path, "exists", return_value=False):
        from server import choice_energy as energy
    from server import visible_components as selector
    from training import reading_distance as d, reading_fit as fit, reading_review as review

    unittest.enterModuleContext(
        patch.object(d.subprocess, "run", side_effect=AssertionError("No probes"))
    )


def row(font=37, span=128, radius=10, inset=15):
    r = [0] * 17
    r[4], r[9], r[11], r[12] = font, span, radius, inset
    return r


def profile(**altered):
    p = dict(
        nav="bottom",
        display="both",
        bar="plain",
        active="line",
        inset=18,
        tabSize=12,
        button="ink",
        icon="none",
        height=48,
        label=15,
        round=14,
        weight=700,
        body=16,
        align="right",
        bodyAlign="center",
        headline=36,
        actionAlign="center",
        merit=1.0,
    )
    return dict(p, **altered)


def observed(scale=1):
    nav = dict(
        top=0,
        format=0,
        inset=10 * scale,
        size=12 * scale,
        icon=22 * scale,
        minWidth=70 * scale,
        height=50 * scale,
        labelDeficit=0,
        touchDeficit=2,
    )
    nav["fallback"] = dict(nav, format=1)
    chars = [
        dict(width=w * scale, height=h * scale, lines=n, lineHeight=h * scale / n)
        for w, h, n in [(100, 42, 1), (400, 60, 3), (70, 18, 1)]
    ]
    return nav, chars


class Projection(unittest.TestCase):
    def test_live_projection_and_feature_parity_across_bounded_changes(self):
        rng = np.random.default_rng(3199)
        entries = []
        for i in range(18):
            r = row(*rng.integers([8, 65, 0, 0], [100, 330, 50, 27]).tolist())
            p = profile(
                nav=("top", "bottom")[i % 2],
                display=("text", "icons", "both")[i % 3],
                bar=d.meta.VALUES["bar"][i % 4],
                active=d.meta.VALUES["active"][i % 3],
                button=d.meta.VALUES["button"][(i // 2) % 4],
                icon=("none", "start", "end")[i % 3],
                label=13 + i % 4,
                round=i,
                height=42 + i,
                inset=i,
                weight=500 + 20 * i,
                body=12 + i % 5,
                align=("center", "left", "right")[i % 3],
                bodyAlign=("center", "left")[i % 2],
                tabSize=10 + i % 4,
            )
            self.assertEqual(d.marks(r, p), selector.collapse(r, p))
            entries.append(d.marks(r, p))
        for a, b in combinations(entries, 2):
            features = d.features(a, b)
            self.assertEqual(len(features), 18)
            self.assertEqual(features, selector.delta(a, b))
            self.assertEqual(features, d.features(b, a))
            self.assertTrue(all(0 <= x <= 1 for x in features))
        self.assertEqual(d.features(a, a), (0.0,) * 18)

    def test_hidden_fields_do_not_inflate_distance_and_radius_is_clamped(self):
        r = row(font=80, radius=55)
        p = profile(icon="start")
        changed = dict(p, icon="end", headline=18, actionAlign="left", merit=100, round=55)
        self.assertEqual(d.marks(r, p), d.marks(r, changed))
        self.assertEqual(d.surface(r, p)["heading"], 62)
        self.assertEqual(d.surface(r, p)["radius"], 24)
        self.assertEqual(d.surface(row(font=5), p)["heading"], 24)
        text = ["unused"] * 7 + ["title", "body", "cta", "one|two"]
        state = d.surface(r, p)
        self.assertEqual(d.menu(text, state, 360)["labels"], ["one", "two"])
        self.assertEqual(set(d.menu(text, state, 360)), set(d.NAV_KEYS) | {"labels", "width"})
        self.assertEqual(d.labels(text, state, 360), d.labels(text, d.surface(r, changed), 360))
        self.assertAlmostEqual(
            d.labels(text, state, 360)[2]["width"] / p["label"], selector.guard(p, r), places=4
        )

    def test_projection_units_fallback_hidden_glyphs_wrapping_and_role_order(self):
        state = d.surface(row(), profile())
        vector, flags = d.projection(state, 360, *observed())
        self.assertEqual(vector.shape, (37,))
        np.testing.assert_allclose(vector[:14], [0, 0, 10, 12, 0, 70, 50, 0, 1, 10, 0, 22, 70, 50])
        np.testing.assert_allclose(vector[14:22], [0, 1, 1, 0, 48, 12, 700, 128])
        np.testing.assert_allclose(
            vector[22:], [212, 100, 42, 1, 42, 0, 312, 60, 3, 20, 29, 70, 18, 1, 18]
        )
        np.testing.assert_array_equal(flags, [0, 1, 0, 0, 1])
        scaled, other = d.projection(state, 412, *observed(412 / 360))
        np.testing.assert_allclose(scaled, vector, atol=1e-10)
        np.testing.assert_array_equal(flags, other)
        nav, chars = observed()
        del nav["fallback"]
        nav["labelDeficit"] = 2
        main, pressure = d.projection(state, 360, nav, chars)
        np.testing.assert_array_equal(main[:7], main[7:14])
        np.testing.assert_array_equal(pressure, [0, 1, 0, 1, 1])
        with self.assertRaises(ValueError):
            d.projection(state, 360, nav, chars[:2])

    def test_each_of_37_measurements_affects_only_one_of_three_roles(self):
        a = np.zeros((2, 37, 37))
        b = np.stack([np.eye(37), np.eye(37) * 1000.0])
        dist = d.distances(a, b)
        self.assertEqual(dist.shape, (2, 37, 3))
        self.assertTrue(((0 <= dist) & (dist <= 1)).all())
        np.testing.assert_allclose(dist, d.distances(b, a))
        np.testing.assert_array_equal(d.distances(a, a), 0.0)
        # role order is typography, button, navigation.
        roles = [2] * 16 + [1] * 4 + [0, 1] + [0] * 10 + [1] * 5
        np.testing.assert_array_equal(
            dist > 0, np.broadcast_to(np.eye(3, dtype=bool)[roles], dist.shape)
        )
        np.testing.assert_allclose(dist[1].sum(0), [1, 1, 1])
        np.testing.assert_allclose(dist[0, [1, 8], 2], [1 / 28, 1 / 28])
        np.testing.assert_allclose(dist[0, 21, 1], 1 / 720)


class Calibration(unittest.TestCase):
    def test_held_topics_and_widths_are_separate(self):
        pools = [([k], []) for k in range(10)]
        with patch.object(d.night, "sources", return_value=(pools[:7], pools[7:])):
            self.assertEqual(d.products("learn"), list(range(6)))
            self.assertEqual(d.products("dev"), [6])
            self.assertEqual(d.products("check"), [7])
        widths = [v for values in d.WIDTHS.values() for v in values]
        self.assertEqual(len(widths), len(set(widths)))
        with self.assertRaisesRegex(ValueError, "held"):
            d.build("check")

    def test_validation_cannot_influence_nnls_or_introduce_cross_role_weights(self):
        rng = np.random.default_rng(99)
        x, dev = rng.random((144, 18)), rng.random((72, 18))
        matrix = np.zeros((18, 3))
        self.assertEqual(sorted(k for block in fit.VISIBLE for k in block), list(range(18)))
        for i, columns in enumerate(fit.VISIBLE):
            matrix[list(columns), i] = np.arange(1, len(columns) + 1) * 0.02

        def solve(y):
            def data(which):
                return {
                    "learn": (x, x @ matrix, np.repeat(np.arange(4), 36)),
                    "dev": (dev, y, np.repeat([4, 5], 36)),
                }[which]

            with (
                patch.object(d, "build", side_effect=data),
                patch.object(d, "OUT") as root,
                patch.object(fit, "FILE") as file,
                patch("builtins.print"),
            ):
                root.__truediv__.return_value.read_bytes.return_value = b"synthetic"
                file.exists.return_value = False
                return fit.solve()

        a = solve(dev @ matrix)
        b = solve(1 - dev @ matrix)
        np.testing.assert_allclose(a["weights"], matrix.T)
        np.testing.assert_array_equal(a["weights"], b["weights"])
        self.assertEqual(a["metrics"]["learned"]["overall"]["within"], 1.0)
        self.assertEqual(b["metrics"]["learned"]["overall"]["within"], 0.0)
        weights = tuple(tuple((i, w) for i, w in enumerate(r) if w) for r in matrix.T)
        first = d.marks(row(), profile())
        second = d.marks(row(font=62, span=300), profile(button="solid", align="left", display="text"))
        expected = np.clip(np.asarray(d.features(first, second)) @ matrix, 0, 1).mean()
        self.assertAlmostEqual(selector.measure(first, second, weights), expected)

    def test_scan_preserves_width_independent_prefix_and_metric_axes(self):
        deck = np.zeros((2, 3, 5, 9, 37))
        deck[..., 8, 21] = 216
        pressure = np.zeros((2, 3, 5, 9, 5))
        pressure[..., 0, 4] = 1
        scores, flags = review.scan(deck, pressure)
        self.assertEqual(scores.shape, (2, 3, 5, 3, 5))
        self.assertEqual(flags.shape, (2, 3, 5, 5))
        np.testing.assert_array_equal(scores[..., :2, :], 0.0)
        np.testing.assert_allclose(
            scores[..., 2, :],
            np.broadcast_to([0.0, 0.1 * 8 / 36, 0.0, 0.3 * 8 / 36, 0.0], scores[..., 2, :].shape),
        )
        np.testing.assert_allclose(flags[..., 4], 1 / 9)

    def test_report_requires_advantage_over_all_controls_and_safe_pressure(self):
        values = np.full((6, len(review.ARMS), 3, 5), 0.1)
        values[:, -1] += 0.01
        risk = np.zeros((6, len(review.ARMS), 5))

        def passes():
            z = np.zeros(len(review.ARMS))
            return review.report(values, risk, z, z)["passes"]

        self.assertTrue(passes())
        risk[:, -1, 0] = 0.002
        self.assertFalse(passes())
        risk.fill(0)
        values[:, 1] = values[:, -1]
        self.assertFalse(passes())
        values[:, 1] = 0.1
        values[:, -1, 1, 0] = 0.1
        self.assertFalse(passes())


class Selection(unittest.TestCase):
    @staticmethod
    def prior(a, b):
        return sum(a[k] != b[k] for k in ("bar", "active", "button", "align", "icon"))

    @staticmethod
    def distance(a, b):
        return review.raw_distance(a, b, fit.VISIBLE)

    def test_all_prefixes_retain_quality_room_and_both_distance_floors(self):
        rows = [row(font=28 + i, span=120 + i) for i in range(9)]
        base = [
            profile(button=("tint", "solid")[i % 2], align=("left", "right")[i % 2]) for i in range(9)
        ]
        options = [
            [
                dict(p, icon="start", merit=400),
                dict(p, merit=0),
                dict(p, bar=d.meta.VALUES["bar"][i % 4], merit=2),
            ]
            for i, p in enumerate(base)
        ]
        self.assertEqual(
            selector.select(rows[:1], base[:1], options[:1], lambda p: 0, self.prior, self.distance),
            base[:1],
        )
        selected = selector.select(rows, base, options, lambda p: p["merit"], self.prior, self.distance)
        self.assertTrue(any(p["merit"] == 2 for p in selected))
        for i, (r, a, b) in enumerate(zip(rows, base, selected)):
            self.assertIn(b, [a, options[i][-1]])
            self.assertGreaterEqual(selector.guard(b, r), selector.guard(a, r))
        floors = list(energy.coverage(base, self.prior))
        new = list(energy.coverage(selected, self.prior))
        self.assertTrue(selector.retains(new, floors))
        summary = selector.summary(rows, selected, self.distance)
        self.assertEqual(len(summary), 8)
        self.assertTrue(selector.retains(summary, selector.summary(rows, base, self.distance)))
        for n in range(2, 10):
            marks = [d.marks(r, p) for r, p in zip(rows[:n], selected[:n])]
            distances = [self.distance(a, b) for a, b in combinations(marks, 2)]
            np.testing.assert_allclose(summary[n - 2][:2], [min(distances), np.mean(distances)])

    def test_improved_merit_cannot_buy_an_identical_second_hint(self):
        rows = [row(), row(), row()]
        base = [profile(), profile(button="outline"), profile()]
        offers = [[], [profile(merit=20)], []]
        for policy in (True, False):
            chosen = selector.select(
                rows, base, offers, lambda p: p["merit"], self.prior, self.distance, merit_only=policy
            )
            self.assertEqual(chosen, base)


if __name__ == "__main__":
    unittest.main(verbosity=2)
