"""Integration at the provider boundary, no paid provider during tests."""
import json
import unittest
from unittest.mock import patch
from server.composition import parse, prompt, Compose
from server.contracts import Invalid
from server.tests.test_overview import brief
from server.tests.test_independent import BRIEF


def example():
    def line(label,y,to=""):
        return dict(box=[11,y,212,48],fill="none",radius=3,stroke="none",label=label,size=18,
                    color="#123444",weight=680,align="l",icon="",to=to,paths=[])
    return dict(title="온도",reason="체감 기온과 기록을 비교해요.",bg="#fafafa",ink="#111111",accent="#4477ff",height=560,
                layers=[line("온도계",50),line("측정",130,"관측"),line("지난주",206,"관측 기록")],
                menu=dict(side="B",frame=[57,12,2,20],fill="none",stroke="none",active="#111111",
                          ink="#111111",selected="#ffffff",type=[12,20,3,600],keys=[
                              [12,110,0,12,0],[122,110,5,20,2],[232,110,0,18,1]],glyphs=["","M2 4L12 5",""]))


class TestCanvas(unittest.TestCase):
    def test_new_plan_drives_every_request_even_when_cards_would_have_been_enabled(self):
        task=Compose(**dict(BRIEF,surface="app",phase="plan",homeFirst=True,freeCanvas=True))
        info=brief().outline.model_dump(exclude_none=True)
        del info["directions"]
        info["studies"]=["맞춤 장면 "+str(i) for i in range(9)]
        self.assertIn("sketches",prompt(task)[2]["properties"])
        outline=parse(task,json.dumps(info))["design"]
        self.assertEqual(outline["directions"],info["studies"][:3])
        for i in range(10):
            req=brief(outline=outline,galleryIndex=i)
            with patch("server.editions.guide",side_effect=AssertionError),patch("server.editions.apply",side_effect=AssertionError):
                _,raw,contract=prompt(req)
                payload=json.loads(raw)
                if i<9:
                    self.assertEqual(payload["commission"],info["studies"][i])
                self.assertNotIn("composition",payload)
                self.assertIn("layers",contract["properties"])
                v=parse(req,json.dumps(example()))["design"]["variants"][0]
                self.assertNotIn("compositionId",v)
                self.assertEqual(v["canvas"]["nav"]["lifts"],[0,5,0])
                self.assertEqual(v["pages"][0]["blocks"][1]["items"],["관측"])
                self.assertEqual(v["pages"][0]["blocks"][2]["plane"]["y"],206)

    def test_no_coercion_to_grid_or_fixed_art(self):
        data=example()
        data["layers"][0].update(box=[79,54,211,61],fill="#aa33ee:#112233",
                                 paths=["#4488aa:#3355ff|none|0|M12 20H32V56Z"])
        req=brief(freeCanvas=True,galleryIndex=6)
        result=parse(req,json.dumps(data))["design"]["variants"][0]
        p=result["pages"][0]["blocks"][0]["plane"]
        self.assertEqual([p["x"],p["y"],p["w"],p["h"]],[79,54,211,61])
        self.assertEqual(p["paths"],data["layers"][0]["paths"])
        self.assertEqual(p["end"],"#112233")
        self.assertEqual(result["canvas"]["nav"]["glyphs"],data["menu"]["glyphs"])

    def test_reject_broken_unsafe_or_colliding(self):
        req=brief(freeCanvas=True,galleryIndex=1)
        for bad in [dict(label="<img src=x>"),dict(to="운동장"),dict(paths=["<svg>"]),dict(align="var(--x)"),
                    dict(box=[11,100,346,108],size=86),dict(box=[]),dict(paths=["none|none|0|url(x)"]),dict(size="123"),
                    dict(fill="url(#el)")]:
            data=example()
            data["layers"][0].update(bad)
            with self.assertRaises(Invalid,msg=str(bad)):
                parse(req,json.dumps(data))

    def test_independent_of_order_and_index(self):
        for idx in (0,1,9,21):
            req=brief(galleryIndex=idx,freeCanvas=True)
            data=example()
            data["layers"].reverse()
            actual=parse(req,json.dumps(data))["design"]["variants"][0]["pages"][0]["blocks"]
            self.assertEqual([b["label"] for b in actual],["지난주","측정","온도계"])

    def test_joint_model_sketch_continues_to_pages_four_through_nine(self):
        task=Compose(**dict(BRIEF,surface="app",phase="plan",homeFirst=True,freeCanvas=True))
        info=brief().outline.model_dump(exclude_none=True)
        del info["directions"]
        info["sketches"]=[dict(subject="표시"+str(i),focus=[i,2,300,183],typeBox=[70,206,25],
                               bar=[1,60,i,4,11,1,12],display=[0,1,2]) for i in range(9)]
        outline=parse(task,json.dumps(info))["design"]
        req=brief(outline=outline,galleryIndex=7)
        self.assertEqual(json.loads(prompt(req)[1])["focalBounds"],[7,2,300,183])
        nav=parse(req,json.dumps(example()))["design"]["variants"][0]["canvas"]["nav"]
        self.assertTrue(nav["top"])
        self.assertEqual(nav["inset"],7)
        self.assertEqual(nav["labels"],[True,False,True])
        self.assertEqual(nav["icons"],[False,True,True])
        details=brief(outline=outline,galleryIndex=7,continuity="선택한 초안",offset=2)
        self.assertEqual(json.loads(prompt(details)[1])["direction"],"표시7")

    def test_local_overlap_correction(self):
        val=example()
        val["layers"][0]["box"][1]=119
        layers=parse(brief(freeCanvas=True),json.dumps(val))["design"]["variants"][0]["pages"][0]["blocks"]
        self.assertGreater(layers[1]["plane"]["y"],130)

    def test_secondary_pages_still_use_working_controls(self):
        req=brief(freeCanvas=True,galleryIndex=2,offset=2)
        self.assertIn("variants",prompt(req)[2]["properties"])
