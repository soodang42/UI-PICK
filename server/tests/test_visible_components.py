"""The compact ranker may alter hint sets only for free mobile requests."""

from hashlib import sha256
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
from server import atelier, study_prior as prior, visible_components as visible
from server import choice_energy as energy
import json
import unittest


def request(text, **extra):
    return SimpleNamespace(**dict(dict(surface="app", text=text, tasteHints=[], continuity=""), **extra))


class VisibleTests(unittest.TestCase):
    def test_release_review(self):
        source = Path(visible.__file__)
        model = json.loads(source.with_suffix(".json").read_bytes())
        evidence = (source.parents[1] / "training/reading_audit.json").read_bytes().strip()
        audit = json.loads(evidence)
        self.assertEqual(model["validated"], sha256(evidence).hexdigest())
        self.assertEqual(
            audit["plan"]["weights"][source.name],
            sha256(source.read_bytes().replace(b"\r\n", b"\n").replace(b"\n", b"\r\n")).hexdigest(),
        )
        self.assertTrue(visible.read())
        for key in ("dev", "test"):
            self.assertTrue(audit[key]["passes"])
            for comparison in audit[key]["gains"].values():
                self.assertGreater(comparison["band"][0], 0.0)

    def test_prior_art_and_accent_kept_and_identical_on_both_calls(self):
        changed = 0
        for i in range(6):
            req = request("기록을 간편하게 모아보는 도구 " + str(i))
            first = prior.profiles(req, True)
            draw = prior.profiles(req, False)
            with patch.object(visible, "read", return_value=None):
                old = prior.profiles(req, True)
            for a, b, c in zip(first, draw, old, strict=True):
                for key in ("동작", "활자", "탭", "동작모서리", "면명도"):
                    self.assertEqual(a[key], b[key])
                for key in ("시각매체", "시점과빛", "강조색상각과채도", "명도100점_배경_강조"):
                    self.assertEqual(a[key], c[key])
                changed += a != c
        self.assertGreater(changed, 0)

    def test_request_wins(self):
        with patch.object(visible, "calibrated", side_effect=AssertionError("Unexpected rerank")):
            for word in (
                "가운데 정렬",
                "윤곽선 버튼",
                "진한 파란색",
                "상단 메뉴",
                "역광",
                "사진만 사용",
            ):
                prior.profiles(request("동네 행사 " + word), True)
            prior.profiles(request("도구", tasteHints=["round"]))
            prior.profiles(request("도구", continuity="continue"))
            prior.profiles(request("도구", surface="web"))

    def test_all_sizes_and_score(self):
        metric = lambda a, b: visible.measure(a, b, visible.read())
        for size in range(1, 10):
            seed = f"component-test/{size}"
            r = prior.sample(seed)[:size]
            before = atelier.select(r, seed, {})
            old = before[:]
            new = visible.calibrated(
                r, before, seed, {}, atelier._sample, atelier._difference, atelier.likelihood
            )
            self.assertEqual(before, old)
            self.assertTrue(
                visible.retains(visible.summary(r, new, metric), visible.summary(r, before, metric))
            )
            self.assertTrue(
                visible.retains(
                    energy.coverage(new, atelier._difference),
                    energy.coverage(before, atelier._difference),
                )
            )
            for a, b, row in zip(new, before, r, strict=True):
                self.assertGreaterEqual(visible.guard(a, row), visible.guard(b, row))
                self.assertGreaterEqual(
                    energy.merit(a, atelier.likelihood), energy.merit(b, atelier.likelihood)
                )
            self.assertEqual(len(new), size)

    def test_hidden_differences_no_credit(self):
        r = prior.sample("equality")[0]
        p = atelier.select([r], "equality", {})[0]
        a = visible.collapse(r, dict(p, icon="leading", actionAlign="left"))
        b = visible.collapse(r, dict(p, icon="trailing", actionAlign="right", hue=30))
        self.assertEqual(a, b)
        self.assertEqual(visible.measure(a, b, visible.read()), 0.0)
