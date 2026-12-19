from types import SimpleNamespace
from unittest import TestCase
from unittest.mock import patch

from server import mobile_art as art
from training import mobile_art as train


class MobileArtTest(TestCase):
    def test_held_out_gate(self):
        self.assertFalse(art.MODEL["geometry"]["enabled"])
        self.assertTrue(art.MODEL["enabled"])
        self.assertEqual(art.MODEL["evaluation"]["test"]["screens"],260)
        sample = SimpleNamespace(surface="app",text="캐릭터")
        self.assertIn("실루엣",art.guidance(sample))
        with patch.dict(art.MODEL["evaluation"]["test"],brier=1):
            self.assertEqual(art.guidance(sample),"")

    def test_subjects(self):
        req = SimpleNamespace(surface="both", text="앱 아이콘",phase="plan")
        self.assertIn("아이콘",art.guidance(req))
        req.text = "독서"
        self.assertIn("활자",art.guidance(req))
        req.direction = 1
        self.assertIn("활자색",art.guidance(req))
        req.text = "무관한 요청"
        self.assertEqual(art.guidance(req),"")
        req.outline = SimpleNamespace(screens=[],tabs=[1,2])
        self.assertIn("탭 기호",art.guidance(req))
        req.phase = "render"
        req.showcase = False
        self.assertEqual(art.guidance(req),"")
        req.surface = "web"
        req.showcase = True
        self.assertEqual(art.guidance(req),"")

    def test_no_text_in_metrics(self):
        self.assertEqual(set(art.MODEL["profiles"]),set(train.SUBJECTS))
        for values in art.MODEL["profiles"].values():
            self.assertEqual(set(values),set(train.ACTIONS))
            self.assertTrue(all(0 < x < 1 for x in values.values()))
        self.assertEqual(train.metrics([(1,.5),(0,.25)])["brier"],.375)

    def test_feature_separation(self):
        # Issue parsing never receives the fix. Conversely a label is not a target.
        text = "ICON 100 125 300 325, PICTOGRAM 20 60 100 123, PICTOGRAM 200 240 112 135"
        role,signals = train.arrange(text)
        self.assertIsNone(role)
        self.assertTrue(signals["rail"])
        prior,profiles = train.suggest([("s1","icon",{"recognition"}),("s2","type",{"lift"})])
        self.assertGreater(profiles["icon"]["recognition"],prior["recognition"])
        self.assertLess(profiles["type"]["recognition"],prior["recognition"])
