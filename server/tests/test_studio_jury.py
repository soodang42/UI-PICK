from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import patch

from server import studio_jury as jury


def hint(text="전시 소개 랜딩 페이지", **extra):
    return jury.guidance(SimpleNamespace(**{"text":text, "surface":"web", "phase":"plan",
                                            "homeFirst":True, "showcase":False, **extra}))


class StudioJuryTest(TestCase):
    def test_study_scope(self):
        self.assertEqual(len(jury.REPORT["weights"]), len(jury.REPORT["features"]))
        self.assertEqual(len(jury.REPORT["rms"]), len(jury.REPORT["features"]))
        self.assertEqual(jury.REPORT["pooled"]["products"], len(jury.REPORT["nested_penalties"]))
        self.assertEqual(jury.REPORT["pooled"]["n"], sum(d["n"] for d in jury.REPORT["domains"].values()))
        self.assertLess(jury.REPORT["pooled"]["log_loss"], .693147)
        self.assertFalse(jury.REPORT["domains"]["Desktop App"]["accepted"])

    def test_landing_only(self):
        self.assertIn("제목", hint())
        self.assertIn("그림자", hint("Portfolio", phase="render", showcase=True))
        for surface in ("app", "both"):
            self.assertEqual(hint(surface=surface), "")
        self.assertEqual(hint("대시보드와 랜딩 관리"), "")
        self.assertEqual(hint("연습 타이머"), "")
        self.assertEqual(hint(phase="render"), "")
        self.assertEqual(hint(phase="single"), "")
        self.assertEqual(hint(homeFirst=False), "")

    def test_explicit_preferences(self):
        self.assertNotIn("어두운", hint())
        self.assertIn("어두운", hint("다크 랜딩 웹"))
        self.assertNotIn("어두운", hint("다크 말고 화이트 랜딩 웹"))
        self.assertNotIn("어두운", hint("landing page without dark mode"))
        self.assertNotIn("어두운", hint("다크 랜딩 웹", tasteHints=["light"]))
        self.assertNotIn("그림자", hint("강한 그림자의 랜딩 웹"))
        self.assertNotIn("크기", hint("같은 글자 크기로 랜딩 웹"))

    def test_guard(self):
        with patch.object(jury, "REPORT", {}):
            self.assertEqual(hint(), "")
        with patch.dict(jury.REPORT["domains"]["Landing Pages"], accepted=False):
            self.assertEqual(hint(), "")
        with patch.dict(jury.REPORT["domains"]["Landing Pages"]["signals"], {}, clear=True):
            self.assertEqual(hint(), "")
