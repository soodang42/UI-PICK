"""Offline coverage of the learned, on-request mobile design prior."""
import json
import unittest

from server import study_prior as styles, visual_brief
from server.composition import Compose, prompt
from server.tests.test_independent import BRIEF
from server.tests.test_overview import brief


def plan(text):
    return Compose(**dict(BRIEF, text=text, surface="app", phase="plan", homeFirst=True, freeCanvas=True))


class StudyPriorTests(unittest.TestCase):
    def test_scope_and_user_preferences(self):
        for text in ("사진 없이", "텍스트만", "같은 레이아웃", "no images"):
            self.assertNotIn("visualProfiles",json.loads(prompt(plan(text))[1]))
        self.assertFalse(styles.profiles(plan("사진 일기").model_copy(update={"surface":"web"})))
        for text in ("수채화로 만든 다크 모드 운동일지", "일러스트만 쓰고 흰색 배경으로"):
            for p in styles.profiles(plan(text),planning=True):
                self.assertNotIn("시각매체",p)
                self.assertNotIn("명도100점_배경_강조",p)
        req = plan("내일의 하단 메뉴를 고정")
        req.tasteHints = ["warm","round","wide"]
        self.assertTrue(all(set(p)=={"시각매체"} for p in styles.profiles(req,True)))
        self.assertEqual(visual_brief.study(req),visual_brief.proposals(styles.seed(req)))

    def test_determinism_and_cross_project_variation(self):
        seen = set()
        for i in range(48):
            req = plan(f"이번 달 실험 기록 {i}")
            deck = styles.profiles(req,True)
            self.assertEqual(deck,styles.profiles(req,True))
            self.assertEqual(len(deck),9)
            self.assertGreaterEqual(len({p["시각매체"] for p in deck}),5)
            self.assertEqual(len({p["탐색"][1] for p in deck}),3)
            for p in deck:
                L,accent = p["명도100점_배경_강조"]
                self.assertGreaterEqual(abs(L-accent),30)
            self.assertEqual({p["탐색"][0] for p in deck},set(styles.SIDE))
            for w,h,y,t,s,*_ in visual_brief.study(req):
                self.assertTrue(0<=y-h/2 and y+h/2<=534)
                self.assertTrue(0<=t-s/2 and t+s/2<=510)
                self.assertTrue(0<w<=360)
            for row in styles.sample(styles.seed(req)):
                seen.add(tuple(row))
        self.assertEqual(len(seen),48*9)

    def test_same_study_in_planning_and_drawing_no_additional_calls(self):
        text = "먹물의 농도를 기록하는 실험 일지"
        planned = json.loads(prompt(plan(text))[1])
        for index in [0,4,8]:
            req = brief(freeCanvas=False,galleryIndex=index)
            req.freeCanvas = True
            req.text = text
            raw = json.loads(prompt(req)[1])
            self.assertEqual(planned["studio"][index],raw["studio"])
            self.assertTrue(raw["visualProfile"])
            for k,value in raw["visualProfile"].items():
                self.assertEqual(value,planned["visualProfiles"][index][k])
        self.assertEqual(set(styles.MODEL),{"n","groups","quantiles","lower","counts"})
