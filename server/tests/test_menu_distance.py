"""Synthetic planning and distance-model regression checks, without API calls."""

from collections import Counter
from hashlib import sha256
from itertools import combinations
import json
import math
from pathlib import Path
import sys
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from server import composition, menu_study as menu
from training import strip_model, strip_rank


def request(**overrides):
    args = dict(text="합성 좌표 연습 기록", surface="app", tasteHints=[], continuity="")
    return SimpleNamespace(**{**args, **overrides})


def fixture(count=4):
    # Space the focus and type centers apart to isolate menu sampling from
    # the separate collapsed-header intervention during composition.parse.
    labels = ["홈", "측정", "기록", "일정", "검색"][:count]
    icons = ["home", "activity", "clock", "calendar", "search"]
    tabs = [dict(label=s, target=s, icon=icons[i]) for i, s in enumerate(labels)]
    sketches = [
        dict(subject=f"구성 {i}", snapshot=f"수치 {i}", art="none",
             focus=[12, 47*i, 132+19*i, 110], typeBox=[24, 20+46*i, 25+i],
             bar=[0, 64, 12, 8, 26, i % max(1, count), 0], display=[2]*max(1, count))
        for i in range(9)
    ]
    return dict(name="측정판", bindings="value", sketches=sketches, tabs=tabs,
                screens=[dict(name=t, goal=f"{t} 살펴보기") for t in labels or ["홈"]])


def plan(count=4):
    data = fixture(count)
    subjects = [s["subject"] for s in data["sketches"]]
    return composition.Outline(**data, studies=subjects, directions=subjects[:3])


def rows(sketches):
    return [(*s.bar[:5], s.display[0]) for s in sketches]


def strips(heights):
    return [(0, h, 0, 0, 0, 0) for h in heights]


class MenuDistanceTests(unittest.TestCase):
    def setUp(self):
        menu._weights.cache_clear()
        self.addCleanup(menu._weights.cache_clear)

    def assert_safe_choice(self, initial, choices, result, labels, weights):
        self.assertEqual(len(result), 9)
        for i, value in enumerate(result):
            self.assertIn(value, {initial[i], *(c[i] for c in choices)})
        for bound in (max, sum):
            self.assertLessEqual(bound(map(strip_rank.extent, result)),
                                 bound(map(strip_rank.extent, initial)))
        before, after = (Counter((r[0], r[-1]) for r in deck) for deck in (initial, result))
        self.assertTrue(all(abs(before[k] - after[k]) <= 1 for k in before.keys() | after.keys()))

        # Compute prefix checks independently of the searcher's own summary.
        def metrics(deck):
            v = [strip_model.dimensions(r, labels) for r in deck]
            ds = [strip_model.predict(a, b, weights) for a, b in combinations(v, 2)]
            return min(ds), sum(ds)/len(ds), len({(r[0], r[-1]) for r in deck})

        improved = False
        for n in (3, 6, 9):
            old, new = metrics(initial[:n]), metrics(result[:n])
            for actual, baseline in zip(new, old):
                self.assertGreaterEqual(actual + 1e-10, baseline)
            improved |= sum(new[:2]) > sum(old[:2]) + 1e-9
        return improved

    def test_composition_loads_deployed_weights_and_preserves_plan(self):
        # Wrap the real ranker, rather than replacing it with a canned result.
        changed = False
        for n, surface in [(3, "app"), (4, "both")]:
            data = fixture(n)
            raw = json.dumps(data, ensure_ascii=False)
            req = composition.Compose(project_id="test", consent=True, surface=surface,
                                      phase="plan", detailed=True, homeFirst=True,
                                      freeCanvas=True, text=request().text)
            with patch.object(strip_rank, "rank", wraps=strip_rank.rank) as rank:
                actual = composition.parse(req, raw)["design"]
                rank.assert_called_once()
                initial, alternatives, labels, coef = rank.call_args.args[:4]
            self.assertIsInstance(coef, tuple)
            self.assertEqual(len(coef), 26)
            self.assertTrue(0 < sum(coef) < 4 and all(math.isfinite(c) for c in coef))
            self.assertEqual(len(alternatives), strip_rank.SAMPLES)
            self.assertEqual(labels, [t["label"] for t in data["tabs"]])
            self.assertEqual(actual["tabs"], data["tabs"])
            self.assertEqual(actual["bindings"], data["bindings"])
            # The planner can add splash and extend the home goal before
            # refining the menu. Compare against the same pipeline without it.
            with patch.object(menu, "refine", return_value=None):
                prior = composition.parse(req, raw)["design"]
            self.assertEqual({k: v for k, v in actual.items() if k != "sketches"},
                             {k: v for k, v in prior.items() if k != "sketches"})
            self.assertEqual(actual["studies"], [s["subject"] for s in data["sketches"]])
            self.assertEqual(actual["directions"], actual["studies"][:3])
            for a, b in zip(actual["sketches"], data["sketches"], strict=True):
                self.assertEqual(a["bar"][5:], b["bar"][5:])
                self.assertEqual(a["display"], [a["display"][0]] * n)
                for k in ("subject", "snapshot", "art", "focus", "typeBox"):
                    self.assertEqual(a[k], b[k])
            decoded = composition.Outline.model_validate(actual)
            changed |= self.assert_safe_choice(initial, alternatives, rows(decoded.sketches),
                                               labels, coef)
            menu.refine(req, decoded)
            self.assertEqual(decoded.model_dump(exclude_none=True), actual)
            menu._weights.cache_clear()
            self.assertEqual(composition.parse(req, raw)["design"], actual)
        self.assertTrue(changed, "The deployed search never improved either synthetic deck")

    def test_user_intent_and_nonmobile_surface_bypass_sampling(self):
        inputs = [request(text=t) for t in ("하단 탭은 유지", "상단 바", "아이콘만",
                                            "같은 배치", "keep the bottom navigation")]
        inputs.extend([request(surface="web"), request(continuity="기존 1"),
                       request(tasteHints=["round"])])
        with patch.object(menu, "_draw", side_effect=AssertionError("sampler called")):
            for req in inputs:
                with self.subTest(req=req):
                    p = plan()
                    before = p.model_dump()
                    menu.refine(req, p)
                    self.assertEqual(p.model_dump(), before)

    def test_preserve_intentional_sketch_controls(self):
        for kind in ("mixed", "symbols", "raised", "varied", "absent"):
            p = plan()
            if kind == "mixed":
                p.sketches[8].display = [2, 2, 0, 3]
            elif kind == "symbols":
                p.sketches[7].display = [1]*4
            elif kind == "raised":
                p.sketches[6].bar[6] = 4
            elif kind == "varied":
                for s in p.sketches[:4]:
                    s.bar[0] = 1
            else:
                p.tabs = []
            with self.subTest(kind=kind), patch.object(menu, "_draw") as draw:
                before = p.model_dump()
                menu.refine(request(), p)
                draw.assert_not_called()
                self.assertEqual(p.model_dump(), before)

    def test_unsupported_counts_and_labels_only_use_baseline(self):
        with patch.object(menu, "_weights", side_effect=AssertionError("out of scope")):
            for n, label in [(2, "홈"), (5, "홈"), (4, "123456"), (3, " ")]:
                p = plan(n)
                p.tabs[0].label = label
                expected = p.model_copy(deep=True)
                menu.baseline(request(), expected)
                menu.refine(request(), p)
                self.assertEqual(p, expected)

    def test_unavailable_or_invalid_model_keeps_prior_sampler(self):
        expected = plan()
        menu.baseline(request(), expected)
        source = sha256(Path(menu.__file__).with_suffix(".json").read_text(
            encoding="utf8").encode("utf8")).hexdigest()
        valid = dict(version=1, approved=True, source=source, weights=[.03]*26)
        cases = [
            dict(approved=False), dict(source="other"), dict(version=2), dict(weights=[.01]*25),
            dict(weights=[0]*26), dict(weights=[-.01]+[.04]*25),
            dict(weights=[True]+[.03]*25), dict(weights=[float("nan")]*26),
        ]
        payloads = [json.dumps({**valid, **c}).encode() for c in cases]
        for raw in [*payloads, b"{", b"{}", None]:
            menu._weights.cache_clear()
            with patch.object(Path, "read_bytes", return_value=raw,
                              side_effect=FileNotFoundError if raw is None else None):
                p = plan()
                menu.refine(request(), p)
                self.assertIsNone(menu._weights())
                self.assertEqual(p, expected)
        menu._weights.cache_clear()
        self.assertIsNotNone(menu._weights())
        with patch.dict(sys.modules, {"training": None}):
            p = plan()
            menu.refine(request(), p)
            self.assertEqual(p, expected)

    def test_guard_when_existing_duplicate_hides_additional_copies(self):
        # All prefix minima already equal zero. A larger mean can conceal a
        # triple copy taking the place of a distinct middle-height menu.
        initial = strips([48, 48, 72, 70, 68, 62, 69, 71, 67])
        for place in (5, 8):
            bad = initial.copy()
            bad[place] = initial[0]
            self.assertTrue(menu._more_copies(initial, bad))
        self.assertFalse(menu._more_copies(initial, initial.copy()))
        with patch.object(menu, "_draw", return_value=initial), \
                patch.object(strip_rank, "rank", return_value=bad) as rank:
            p = plan()
            menu.refine(request(), p)
            rank.assert_called_once()
            self.assertEqual(rows(p.sketches), initial)

    def test_earlier_prefix_copies_and_display_distinction(self):
        # Same multiset of strips, but duplicates appear earlier in the deck.
        for place in (2, 5):
            source = strips([48, 52, 56, 60, 64, 68, 72, 50, 48])
            changed = source.copy()
            changed[place], changed[-1] = changed[-1], changed[place]
            self.assertTrue(menu._more_copies(source, changed))
            self.assertFalse(menu._more_copies(changed, source))
            changed[place] = (*changed[place][:5], 3)
            self.assertFalse(menu._more_copies(source, changed))


class StripRankTests(unittest.TestCase):
    def test_budget_and_no_gain_fallback(self):
        initial = strips([58]*8+[70])
        labels = ["홈", "기록", "일정"]
        taller = strips([70]*9)
        exceeds_peak = strips([52]*8+[72])
        # Higher total with unchanged peak, and higher peak with lower total.
        self.assertEqual(strip_rank.rank(initial, [taller], labels, menu._weights()), initial)
        selected = strip_rank.rank(initial, [exceeds_peak], labels, menu._weights())
        self.assertLessEqual(max(map(strip_rank.extent, selected)), 70)
        self.assertEqual(strip_rank.rank(initial, [strips([49]*9)], labels,
                                         menu._weights(), control=lambda a, b: 0), initial)
        for choices, words in (([], labels), ([initial[:8]], labels), ([initial], labels[:2]),
                               ([initial], ["A", "B", ""]), ([initial], ["A", "B", "123456"])):
            self.assertEqual(strip_rank.rank(initial, choices, words, menu._weights()), initial)

    def test_actual_width_can_collapse_nominal_inline_geometry(self):
        weights = menu._weights()
        stack = (0, 60, 0, 0, 0, 2)
        inline = (*stack[:5], 3)

        def measure(labels):
            a, b = (strip_model.dimensions(row, labels) for row in (stack, inline))
            return strip_model.predict(a, b, weights)

        self.assertGreater(measure(["가", "나", "다"]), 0)
        self.assertEqual(measure(["가나다라마"]*4), 0)


if __name__ == "__main__":
    unittest.main()
