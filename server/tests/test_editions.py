"""Offline integration. Exercise a complete series even if content is identical."""
import json
import unittest
from unittest.mock import patch

from server.composition import parse, prompt
from server.dock_style import STYLES
from server.tests.test_overview import brief, home


class EditionTests(unittest.TestCase):
    def test_full_series_with_same_input_preserves_routes_and_uses_all_menus(self):
        for idea in ("오늘의 기온을 관측하고 저장하는 앱", "재료별로 남은 수량을 검색해 예약", "나는 낯선 소리를 엮어 공간을 재생하고 싶어"):
            history, layouts, menus, media, hierarchies = [], set(), set(), set(), set()
            for pos in range(9):
                req = brief(text=idea, avoid=history, galleryIndex=pos, explore=pos>=3)
                data, panels = home()
                panels[1]["art"]=["#445588|none|0|M2 30 L55 40 L19 46 Z"]
                _, payload, _ = prompt(req)
                info = json.loads(payload)
                hierarchies.add(info["composition"])
                self.assertTrue(info["artDirection"])
                result = parse(req, json.dumps(data))["design"]["variants"][0]
                blocks = result["pages"][0]["blocks"]
                self.assertCountEqual([p["title"] for p in panels], [b["label"] for b in blocks])
                self.assertCountEqual([p["target"] for p in panels if p["target"]], [b["items"][0] for b in blocks if b["items"]])
                self.assertEqual(1, sum(x['panel']['zone']=='lead' for x in blocks))
                self.assertEqual(0, sum(x['span']=='half' for x in blocks)%2)
                layouts.add(result['compositionId'])
                media.add(result['artEdition'])
                menus.add(result['suggestedDock'])
                history.append("앱 #0055EE #FFFBBB #777777 rail radius=8 dock="+result['suggestedDock'])
            self.assertEqual(layouts,set(range(9)))
            self.assertEqual(media,set(range(9)))
            self.assertEqual(menus,set(STYLES))
            self.assertEqual(len(hierarchies),9)

    def test_retry_does_not_change_the_art_direction(self):
        a = brief(galleryIndex=5,avoid=['dock=classic'],explore=True)
        b = brief(galleryIndex=5,avoid=['dock=classic','dock=stack'],explore=True,repair=1,problem="repeat")
        for field in ('composition','artDirection'):
            self.assertEqual(json.loads(prompt(a)[1])[field],json.loads(prompt(b)[1])[field])

    def test_explicit_controls_and_legacy_requests(self):
        req = brief(galleryIndex=6,text="위치 고정, 하단 탭 글자만")
        result = parse(req,json.dumps(home()[0]))["design"]["variants"][0]
        self.assertNotIn("compositionId", result)
        self.assertEqual(result['suggestedDock'],'underline')
        with patch('server.editions.profile',return_value={}):
            req = brief(galleryIndex=0)
            self.assertNotIn('composition',json.loads(prompt(req)[1]))
            self.assertNotIn('compositionId',parse(req,json.dumps(home()[0]))["design"]["variants"][0])
        self.assertNotIn('composition',json.loads(prompt(brief())[1]))
