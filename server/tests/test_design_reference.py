import unittest
from server import visual
from unittest.mock import patch

from server import design_reference as ref


class DesignReferenceTests(unittest.TestCase):
    def test_suggestions_are_bounded_and_do_not_echo_user_data(self):
        for brief in ["돛의 떨림으로 일기를 쓰는 앱", "수면 집중 다크 모드",
                      "입력 계산 결과", "일정 여행 지도", "개인 자료 xyzzy"]:
            for surface in ("app", "web", "both"):
                hints = ref.guidance(brief, surface)
                self.assertEqual(len(set(hints)), 3)
                self.assertEqual(len(hints), 3)
                self.assertEqual(hints, ref.guidance(brief, surface))
                for hint in hints:
                    self.assertLessEqual(len(hint), 140)
                    self.assertIn("폭", hint)
                    self.assertNotIn("xyzzy", hint)
                    self.assertNotIn("점수", hint)

    def test_visual_distance_uses_feature_weights_and_unseen_app_folds(self):
        weights = visual.DISTANCE["weights"]
        self.assertEqual(len(weights), len(visual.MODEL["centers"][0]))
        self.assertAlmostEqual(sum(weights), 1, places=6)
        self.assertTrue(all(w >= 0 for w in weights))
        top = weights.index(max(weights))
        v = [0.] * len(weights)
        v[top] = .8
        self.assertAlmostEqual(visual.apart(v, [0.] * len(weights)), weights[top] * .8)
        self.assertEqual(visual.apart(v, v), 0.)
        folds = visual.DISTANCE["folds"]
        self.assertEqual(sum(f["apps"] for f in folds), visual.DISTANCE["apps"])
        self.assertEqual(sum(f["previews"] for f in folds), visual.DISTANCE["previews"])
        self.assertGreater(visual.DISTANCE["learned"], visual.DISTANCE["baseline"])

    def test_box_is_read_from_the_matching_family(self):
        hint = ref._reference("folio", "공간 위")
        self.assertIn("폭 100%", hint)
        self.assertIn("높이 80%", hint)
        self.assertNotEqual(hint, ref._reference("folio", "콘텐츠"))
        self.assertIn("입력 영역", ref._reference("pulse", "입력과 결과"))

    def test_centres_are_retrieved_from_the_layout_model(self):
        chosen = []
        for key in ref._TARGETS:
            row = ref._layout(key, chosen)
            self.assertIn(row, ref._LAYOUT["centers"])
            self.assertNotIn(row, chosen)
            chosen.append(row)

    def test_same_density_or_color_request_does_not_collapse_to_one_draft(self):
        with patch.object(ref, "profiles", return_value=["입력과 결과"] * 3):
            hints = ref.guidance("다크 모드", "web")
            self.assertEqual(len(set(hints)), 3)
            for hint in hints:
                self.assertIn("짙은 바탕", hint)
                self.assertIn("웹 본문", hint)
