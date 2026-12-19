"""Cold-start learning is on without a user profile or a second inference call."""
import json
import unittest
from unittest.mock import patch

from server import designer, navigation
from server.composition import parse,prompt,Compose
from server.tests.test_independent import BRIEF
from server.tests.test_overview import brief,home


class DesignerTest(unittest.TestCase):
    def test_history_free_brief(self):
        for surface in ("app","web","both"):
            request=Compose(**{**BRIEF,"surface":surface,"homeFirst":True,"phase":"plan"})
            _,raw,_=prompt(request)
            payload=json.loads(raw)
            self.assertNotIn("taste",payload)
            self.assertEqual(len(set(payload["craft"]["inspiration"])),3)
            self.assertIn(designer.REVIEW["brand_identity"],payload["craft"]["check"])
            self.assertEqual(designer.REVIEW["action"] in payload["craft"]["check"],surface!="app")
            self.assertNotIn("evaluator_id",raw)
            self.assertNotIn("importance",raw)
        self.assertFalse(designer.HCB["direct"]["accepted"])
        self.assertFalse(designer.HCB["review"]["rank_accepted"])
        self.assertFalse(designer.FDB["accepted"])

    def test_request_and_direction(self):
        def inspiration(req):
            return json.loads(prompt(req)[1])["craft"]["inspiration"]
        choices=[inspiration(brief().model_copy(update={"direction":i})) for i in range(3)]
        self.assertEqual(len(set(choices)),3)
        self.assertNotEqual(inspiration(brief(text="포스터와 일러스트 중심의 전시")),
                            inspiration(brief(text="텍스트 중심 데이터 대시보드")))
        self.assertNotIn("craft",json.loads(prompt(brief(offset=2))[1]))
        with patch.object(designer,"POOL",[]):
            self.assertNotIn("craft",json.loads(prompt(brief())[1]))

    def test_first_use_element_guidance(self):
        learned=designer.ELEMENTS
        self.assertFalse(learned["extended"]["accepted"])
        self.assertEqual(learned["baseline"]["n"],learned["extended"]["n"])
        phrases={}
        for domain,v in designer.POOL:
            group=learned["profiles"][domain]
            self.assertEqual(set(group),{"layout","surfaces"})
            for family in group:
                evidence=learned["evaluation"][family]
                self.assertTrue(evidence["accepted"])
                self.assertLess(evidence["conditioned"],.9*evidence["pooled"])
                self.assertGreater(evidence["wins"],evidence["products"]/2)
                self.assertGreater(evidence["lower"],0)
            phrases[domain]=tuple(designer.element_hints(v))
        self.assertEqual(len(set(phrases.values())),2)
        req=brief()
        rendered=json.loads(prompt(req)[1])["craft"]["inspiration"]
        shape=designer.treatments(req)[designer.index(req)]
        for hint in designer.element_hints(shape):
            self.assertIn(hint,rendered)
        with patch.dict(learned["evaluation"]["layout"],accepted=False):
            self.assertEqual(len(designer.element_hints(shape)),1)
            with patch.dict(learned["evaluation"]["surfaces"],accepted=False):
                self.assertEqual(designer.element_hints(shape),[])

    def test_icons_stay_editable_and_automatic(self):
        data,blocks=home()
        blocks[1]["detail"]="撮影하고 저장"
        for word,style in (("기하학","cut"),("볼드 아이콘","solid"),("얇은 선","line"),("투톤","duo")):
            request=brief(text="기온을 확인하는 앱, "+word)
            result=parse(request,json.dumps(data))["design"]["variants"][0]
            self.assertEqual(result["suggestedCraft"],style)
            self.assertIn("촬영하고 저장",[b["panel"]["detail"] for b in result["pages"][0]["blocks"]])
        self.assertEqual(len(navigation.ICONS),len(set(navigation.ICONS)))

    def test_explicit_layout_and_continuity(self):
        base=dict(focusX=.7,focusY=.4,area=.2,density=.5,toolsY=.8)
        block=dict(frame=base.copy(),span="full",panel=dict(role="feature",art=["shape"]),label="새 기록")
        variant=dict(pages=[dict(blocks=[block])],round=14)
        designer.refine(variant,brief(text="그림은 오른쪽에 배치"))
        self.assertEqual(block["frame"],base)
        variant.pop("suggestedCraft")
        designer.refine(variant,brief(continuity="home #ffffff"))
        self.assertNotIn("suggestedCraft",variant)
        self.assertEqual(block["frame"],base)
