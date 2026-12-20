import re
import unittest
from types import SimpleNamespace

from server import ink_study as ink
from server.open_palette import to_lab


class InkStudyTests(unittest.TestCase):
    def test_distributed_swatches_per_request(self):
        self.assertEqual(ink.MODEL["n"],34)
        self.assertEqual(set(ink.MODEL),{"mass","mean","n","lower"})
        samples = ink.propositions("주말마다 모으는 노트")
        self.assertEqual(len(set(x[2] for x in samples)),9)
        self.assertEqual(samples,ink.propositions("주말마다 모으는 노트"))
        self.assertNotEqual(samples,ink.propositions("또 다른 공책"))
        def light(v):
            return to_lab(bytes.fromhex(v[1:]))[0]
        for dark,sky,accent,glint,p in samples:
            self.assertGreater(light(sky)-light(dark),.30)
            self.assertGreater(light(glint)-light(sky),.10)
            self.assertGreaterEqual(p,20)
            self.assertLessEqual(p,75)

    def test_short_ninth_hint_follows_overrides(self):
        req = SimpleNamespace(galleryIndex=8,direction=1,text="열차 운행 기록",tasteHints=[])
        hint = ink.guidance(req)
        self.assertLessEqual(len(hint),130)
        self.assertEqual(len(re.findall(r"#[0-9A-F]{6}",hint)),4)
        self.assertIn(ink.propositions(req.text)[8][2],hint)
        req.tasteHints = ["cool"]
        self.assertEqual(ink.guidance(req),"")
        req.tasteHints = []
        for text in ("#221155 고정","검은색만","흑백 기록","붉은색으로","파란 하늘색","다크 모드","no illustrations"):
            req.text = text
            self.assertEqual(ink.guidance(req),"",text)
