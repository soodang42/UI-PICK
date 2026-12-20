"""Integration at the provider boundary, no paid provider during tests."""
import json
import unittest
from unittest.mock import patch
from server.composition import parse, prompt, Compose
from server.canvas import luma, readable
from server.service import payload, OPENAI, COMPOSE_MAX_IN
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
    def test_photo_is_not_covered_by_generated_background_and_caption_is_visible(self):
        req=brief(freeCanvas=True,text="지도에 기록하는 앱")
        data=example()
        data["layers"][:0]=[dict(data["layers"][0],label="풍경@daily10:0:27",size=0,box=[0,0,360,111]),
                           dict(data["layers"][0],size=0,box=[0,0,360,595],label="배경",fill="#ffffff")]
        blocks=parse(req,json.dumps(data))["design"]["variants"][0]["pages"][0]["blocks"]
        self.assertEqual(blocks[1]["plane"]["photo"],"daily10")
        self.assertEqual(blocks[2]["plane"]["color"],"#ffffff")
        self.assertGreaterEqual(max(blocks[1]["plane"]["shade"]),59)

    def test_vector_artist_uses_same_call_and_authored_geometry(self):
        from server.canvas import Sketch
        req=brief(freeCanvas=True,galleryIndex=7,printArt=True)
        req.outline.sketches=[Sketch(subject=f"그림 {i}",art=f"일몰의 산 {i}",focus=[0,25,360,220],typeBox=[8,100,25],
                                     bar=[0,58,5,2,14,0,0],display=[2]) for i in range(9)]
        instructions,raw,schema=prompt(req)
        self.assertEqual(json.loads(raw)["artwork"],"일몰의 산 7")
        self.assertIn("print",schema["required"])
        self.assertIn("320",instructions)
        self.assertNotIn("print",prompt(req.model_copy(update={"text":"그림 없이 기록만"}))[2]["required"])
        scene=example()
        scene["print"]=dict(box=[0,290,360,280],radius=8,paper="#004466",light="#feeebb",shade=[0,15],
                     to="관측",technique="gouache",marks=["#118822|none|0|M0 0L0 20L30 11Z"]*7)
        art=parse(req,json.dumps(scene))["design"]["variants"][0]["pages"][0]["blocks"][0]
        self.assertEqual(art["plane"]["photo"],"art8")
        self.assertEqual(art["plane"]["print"]["marks"],scene["print"]["marks"])
        self.assertEqual(art["items"],["관측"])
        scene["print"]["marks"]=["none|none|0|<img>"]*7
        with self.assertRaises(Invalid):
            parse(req,json.dumps(scene))

    def test_commissioned_tiles_are_scoped_and_do_not_change_metadata(self):
        plan=Compose(**dict(BRIEF,surface="app",phase="plan",homeFirst=True,freeCanvas=True))
        payload_plan=payload(plan,OPENAI)
        self.assertEqual(payload_plan["reasoning"]["effort"],"medium")
        self.assertIn("art",payload_plan["text"]["format"]["schema"]["properties"]["sketches"]["items"]["properties"])
        req=brief(freeCanvas=True,galleryIndex=8,projectPalette=["#0b0b21","#ffebe2","#bb7821"])
        self.assertEqual(payload(req,OPENAI)["reasoning"]["effort"],"low")
        self.assertIn("@art9",prompt(req)[0])
        artwork=example()
        with self.assertRaises(Invalid):
            parse(req,json.dumps(artwork))
        artwork["layers"].append(dict(artwork["layers"][0],size=0,label="풍경@art9:0:72",box=[0,300,360,240]))
        def layer(q):
            return parse(q,json.dumps(artwork))["design"]["variants"][0]["pages"][0]["blocks"][-1]
        b=layer(req)
        self.assertEqual(b["plane"]["photo"],"art9")
        self.assertEqual(b["label"],"풍경")
        self.assertNotIn("photo",layer(req.model_copy(update={"projectPalette":None}))["plane"])
        self.assertNotIn("photo",layer(req.model_copy(update={"text":"사진 없이 정리"}))["plane"])
        self.assertNotIn("photo",layer(req.model_copy(update={"text":"그림 없이 글씨만"}))["plane"])
        self.assertEqual(layer(req.model_copy(update={"text":"사진 없이 일러스트만"}))["plane"]["photo"],"art9")

    def test_photo_drawings_are_local_named_targets_and_can_be_excluded(self):
        data=example()
        data["layers"].append(dict(data["layers"][0],label="낮잠@daily3:0:80",box=[10,280,220,180],
                                   size=0,to="관측"))
        req=brief(freeCanvas=True,text="고양이의 낮잠을 기록하는 앱")
        self.assertIn("잠든 고양이",prompt(req)[0])
        def picture():
            return parse(req,json.dumps(data))["design"]["variants"][0]["pages"][0]["blocks"][-1]
        b=picture()
        self.assertEqual(b["label"],"낮잠")
        self.assertEqual(b["items"],["관측"])
        self.assertEqual(b["plane"]["photo"],"daily3")
        self.assertEqual(b["plane"]["shade"],[0,80])
        self.assertNotEqual(b["plane"]["fill"],"none")
        # Suppress foreign IDs and honor an explicit opt-out even if the model
        # tries to use a known photo. Neither case may leave a blank button.
        data["layers"][-1]["label"]="낮잠@fake3"
        with self.assertRaises(Invalid):
            picture()
        data["layers"][-1]["label"]="낮잠@daily3"
        req=brief(freeCanvas=True,text="사진 없이 고양이의 낮잠을 기록하는 앱")
        self.assertNotIn("잠든 고양이",prompt(req)[0])
        with self.assertRaises(Invalid):
            picture()
        data["layers"][-1]["to"]=""
        self.assertNotIn("photo",picture()["plane"])

    def test_learning_applies_at_first_use_without_assigning_a_template(self):
        for req in [Compose(**dict(BRIEF,surface="app",phase="plan",homeFirst=True,freeCanvas=True)),
                    brief(freeCanvas=True,galleryIndex=0,tasteHints=["rich","words"])]:
            data=json.loads(prompt(req)[1])
            study=data["quality"]
            self.assertIn("colorRoles",study)
            self.assertTrue(study["check"])
            self.assertNotIn("inspiration",study)
            if req.tasteHints:
                self.assertEqual(study["taste"],["정보가 풍부한 화면","활자 중심"])
            size=len(json.dumps(payload(req,OPENAI),ensure_ascii=False).encode())+2048
            self.assertLess(size,COMPOSE_MAX_IN)

    def test_learning_reads_the_ninth_commission_without_changing_the_original_plan(self):
        req=brief(freeCanvas=True,galleryIndex=8)
        req.outline.studies=["구상 "+str(i) for i in range(9)]
        before=req.model_dump()
        def inspect(data,local):
            self.assertEqual(local.outline.directions[local.direction],"구상 8")
            self.assertEqual(local.outline.screens[local.offset].goal,"구상 8")
            data["craft"]={"check":["조명"],"inspiration":"고정 윤곽"}
            data["designStudy"]={"colorRoles":"최신 명도 관계"}
        with patch("server.critique.enrich",side_effect=inspect):
            study=json.loads(prompt(req)[1])["quality"]
        self.assertEqual(study,{"check":["조명"],"colorRoles":"최신 명도 관계"})
        self.assertEqual(req.model_dump(),before)

    def test_subtle_color_repair_preserves_hue_and_existing_accessible_type(self):
        self.assertEqual(readable("#193352","#fcffff"),"#193352")
        for fg,bg in [("#66b5d8","#f9fbff"),("#3a224e","#241625"),("#808080","#777777")]:
            corrected=readable(fg,bg)
            a,b=sorted([luma(bg),luma(corrected)])
            self.assertGreaterEqual((b+.05)/(a+.05),4.5)
            if fg!="#808080":
                self.assertEqual(len(set(bytes.fromhex(corrected[1:]))),3)

    def test_small_links_can_grow_without_moving_their_center_or_covering_a_neighbor(self):
        req=brief(freeCanvas=True)
        data=example()
        data["layers"][1].update(size=9,box=[20,130,112,20])
        def link():
            return parse(req,json.dumps(data))["design"]["variants"][0]["pages"][0]["blocks"][1]["plane"]
        p=link()
        self.assertEqual((p["size"],p["h"],p["y"]+p["h"]/2),(12,44,140))
        data["layers"][2]["box"][1]=155
        p=link()
        self.assertEqual(p["y"]+p["h"]/2,140)
        self.assertLessEqual(p["y"]+p["h"],153)
        data["layers"][1].update(fill="#006655",size=11,box=[20,110,112,40])
        p=link()
        self.assertEqual((p["size"],p["h"],p["y"]),(14,40,110))

    def test_repair_targets_failure_and_retains_the_full_brief(self):
        hints=set()
        for problem in ["output_limit","repeat","target","missing_layout"]:
            req=brief(freeCanvas=True,repair=1,problem=problem)
            guide,raw,_=prompt(req)
            self.assertEqual(json.loads(raw)["brief"],req.text)
            hints.add(guide)
        self.assertEqual(len(hints),4)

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
        rows=outline["sketches"]
        self.assertGreater(len({s["typeBox"][1] for s in rows}),3)
        self.assertGreater(len({tuple(s["focus"]) for s in rows}),3)
        self.assertEqual(rows[7]["subject"],"표시7")
        self.assertEqual(json.loads(prompt(req)[1])["focalBounds"],rows[7]["focus"])
        self.assertEqual(json.loads(prompt(req)[1])["displayType"],rows[7]["typeBox"])
        fixed=task.model_copy(update={"text":"제목은 상단 고정"})
        self.assertEqual(parse(fixed,json.dumps(info))["design"]["sketches"][7]["focus"],[7,2,300,183])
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
