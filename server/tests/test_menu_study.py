import json
import unittest
from server.tests.fit_check import assert_fit
from pathlib import Path
from types import SimpleNamespace as NS

from server import menu_study as menu
from server.canvas import Sketch
from training.visual_brief import fit


def plan(count=4):
    tabs = [NS(label="메뉴"+str(i)) for i in range(count)]
    sketches = [Sketch(subject=f"장면 {i}",focus=[0,20,200+16*i,315-i*8],typeBox=[8,38,23+i],
                       bar=[0,64,12,8,26,0,0],display=[2,2,2]) for i in range(9)]
    return NS(sketches=sketches,tabs=tabs)


class MenuStudyTests(unittest.TestCase):
    def test_reproduces_and_balances_only_menu_geometry(self):
        rows = json.loads((Path(__file__).resolve().parents[2]/"training"/"menu_study.json").read_text())
        assert_fit(self, fit(rows), menu.MODEL)
        req = NS(text="미술 전시의 계절을 모으는 앱")
        for count in (2,3,4,5):
            p = plan(count)
            before = [s.model_dump(exclude={"bar","display"}) for s in p.sketches]
            menu.refine(req,p)
            self.assertEqual(before,[s.model_dump(exclude={"bar","display"}) for s in p.sketches])
            self.assertGreaterEqual(len({(s.bar[0],s.display[0]) for s in p.sketches}),3)
            for s in p.sketches:
                self.assertEqual(len(s.bar),7)
                self.assertEqual(len(s.display),count)
                self.assertNotIn(1,s.display)
                self.assertTrue(48 <= s.bar[1] <= 72)
            saved = repr(p)
            menu.refine(req,p)
            self.assertEqual(saved,repr(p))

    def test_explicit_and_absent_menus_remain_unchanged(self):
        for text,n in [("하단 탭 사용",4),("상단 내비게이션 고정",3),("icon-only nav",5),
                       ("메뉴는 글자로",3),("기록",1),("기록",0)]:
            p = plan(n)
            original = repr(p)
            menu.refine(NS(text=text),p)
            self.assertEqual(original,repr(p))
