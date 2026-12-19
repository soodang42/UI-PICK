"""Exercise the real plan, home and parser entry points with no network calls."""
import json
import unittest
from types import SimpleNamespace
from unittest.mock import patch

from server import brand_light as art, designer


def brief(**kwargs):
    from server.tests.test_overview import brief as make_brief
    return make_brief(**kwargs)


def checks(req):
    from server.composition import prompt
    return json.loads(prompt(req)[1]).get("craft",{}).get("check",[])


def drawing(text, **opts):
    from server.composition import parse
    from server.tests.test_overview import home
    data,blocks=home()
    art=["#D8EAFF|none|0|M10 5 L140 30 L48 80 Z","#DEEFFF|none|0|M0 0 L120 25 L50 95 Z",
         "#FCFAFE|none|0|M60 15 L142 38 L80 40 Z"]
    blocks[1]["art"]=art
    result=parse(brief(text=text,**opts),json.dumps(data))["design"]["variants"][0]
    return art,result["pages"][0]["blocks"][1]


class BundledArtTest(unittest.TestCase):
    def test_loaded_art_signals(self):
        req=SimpleNamespace(text="빛나는 캐릭터 포스터",outline=SimpleNamespace(directions=["","",""]),
                            direction=0,phase="render",tasteHints=[],surface="app")
        self.assertTrue(art.MODEL and designer.POOL)
        self.assertTrue(art.guidance(req,designer.treatments(req),0))


class BrandLightTest(unittest.TestCase):
    def test_study_gate(self):
        self.assertEqual(art.MODEL["validation"]["groups"],33)
        self.assertTrue(art.MODEL["validation"]["accepted"])
        self.assertGreater(art.MODEL["validation"]["interval"][0],.25)
        with patch.object(art,"MODEL",None):
            self.assertFalse(any("그림이 필요" in s for s in checks(brief(text="포스터 앱"))))

    def test_different_readings_of_the_same_mood(self):
        groups=[]
        for text in ("부드러운 일러스트 일기장","대담한 캐릭터 포스터"):
            lines=[]
            for direction in range(3):
                req=brief(text=text).model_copy(update={"direction":direction})
                notes=checks(req)
                self.assertLessEqual(len(notes),6)
                lines.append(next(x for x in notes if "그림이 필요" in x))
            self.assertEqual(len(set(lines)),3)
            groups.append(lines)
        self.assertNotEqual(groups[0],groups[1])

    def test_no_art_and_continuity(self):
        for req in (brief(text="그림 없이 텍스트 중심"), brief(text="포스터",continuity="home #ffffff"),
                    brief(text="포스터",offset=2),brief(text="포스터",tasteHints=["words"])):
            self.assertFalse(any("그림이 필요" in v or "그림은 작은" in v for v in checks(req)))

    def test_use_existing_inverse_only_when_allowed(self):
        text="대담한 캐릭터 포스터"
        original,b=drawing(text)
        self.assertEqual(b["panel"]["tone"],"ink")
        self.assertEqual(b["panel"]["art"],original)
        self.assertEqual(b["items"],["관측 기록"])
        for suffix in (" 오른쪽에"," #fafafa"," 파란색"," 밝은 배경"," 그대로"):
            self.assertEqual(drawing(text+suffix)[1]["panel"]["tone"],"tint")
        self.assertEqual(drawing("포근한 캐릭터 일러스트")[1]["panel"]["tone"],"tint")

    def test_first_use_signals_are_scoped(self):
        from server.tests.test_critique import plan
        web=" ".join(checks(plan(text="작가 포트폴리오 랜딩 페이지")))
        app=" ".join(checks(plan(text="따뜻한 캐릭터와 일러스트", surface="app")))
        self.assertIn("제목의 한 구절",web)
        self.assertNotIn("모바일 검토",web)
        self.assertIn("실루엣",app)
        self.assertNotIn("제목의 한 구절",app)
        self.assertNotIn("그림이 필요",app)
