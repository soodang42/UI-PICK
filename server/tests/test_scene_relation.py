import json
import unittest
from server.contracts import Invalid
from server.tests.test_canvas import example
from server.composition import parse
from server import scene_relation as scene
from server.canvas import Sketch
from server.composition import prompt
from server.tests.test_overview import brief


def drawings():
    return [Sketch(subject='장면 '+str(i),art='추상적인 물결',focus=[21,40,318,259],typeBox=[20,344,38],
                   bar=[0,50,0,0,0,0,0],display=[0,0,0]) for i in range(9)]


class SceneTests(unittest.TestCase):
    def test_learning_beats_independent_holdout(self):
        report=scene.MODEL['metrics']
        self.assertGreater(report['joint']['pair_fraction'],.55)
        self.assertGreater(report['joint']['log_density'],report['independent']['log_density'])
        self.assertAlmostEqual(sum(scene.MIX),1,places=5)

    def test_new_suggestions_and_live_payload(self):
        sketches=drawings()
        orig=[s.model_dump() for s in sketches]
        req=brief(freeCanvas=True,galleryIndex=4)
        req.outline.sketches=sketches
        a=scene.propose(req.text,sketches)
        self.assertEqual(a[:5],scene.propose(req.text,sketches[:5]))
        self.assertNotEqual(a,scene.propose('다른 서비스',sketches))
        self.assertEqual(orig,[s.model_dump() for s in sketches])
        self.assertEqual(len(set(a)),9)
        _,data,_=prompt(req)
        # The nominal relation is 52 units tall. A learned button can use
        # a different height while retaining the center and width.
        payload=json.loads(data)
        self.assertEqual(scene.interaction(a[4],38,None),[*a[4][-3:],52])
        x,y,w,h=payload['interaction']
        self.assertEqual([x,2*y+h,w],[a[4][-3],2*a[4][-2]+52,a[4][-1]])
        self.assertEqual(h,payload['visualProfile']['동작'][1])
        self.assertEqual(w,payload['visualProfile']['동작폭'])
        self.assertTrue(44<=h<=62 and y>=10 and y+h<=522)
        req.text='같은 레이아웃으로 상단 고정'
        self.assertNotIn('interaction',json.loads(prompt(req)[1]))
        req.text='다른 주제'
        req.outline.sketches[4].art='none'
        self.assertIsNone(scene.advice(req,4))
        self.assertIsNone(scene.advice(req,10**10))

    def test_clickable_foreground_is_a_separate_validated_layer(self):
        req=brief(freeCanvas=True,galleryIndex=2)
        req.outline.sketches=drawings()
        req.text+=" 전용 조작부"
        req.outline.sketches[2].snapshot="날씨 5회 관측"
        self.assertIn("control",prompt(req)[2]["required"])
        v=example()
        v["control"]=dict(v["layers"][0],box=[30,300,130,62],to="관측",label="관측 이력",
                          paths=["none|#111111|2|M0 22L23 11L33 55",
                                 "#223344|none|0|M18 4H26V12H18Z",
                                 "none|#345678|3|M3 51H89"])
        page=parse(req,json.dumps(v))["design"]["variants"][0]["pages"][0]
        self.assertEqual(page["blocks"][-1]["items"],["관측"])
        self.assertEqual(len(page["blocks"][-1]["plane"]["paths"]),3)
        for changes in (dict(paths=["none|#ffffff|1|<img>"]*3),dict(to="미등록"),dict(box=[11,130,212,48])):
            with self.assertRaises(Invalid):
                parse(req,json.dumps(dict(v,control=dict(v["control"],**changes))))
        req.text="텍스트만"
        self.assertNotIn("control",prompt(req)[2]["required"])

    def test_safe_ranges_and_no_action_headline_collision(self):
        sketches=drawings()
        sketches[4].focus=[-1818,1000,355,1]
        for j in range(12):
            rows=scene.propose(str(j),sketches)
            self.assertEqual(len(rows),9)
            for row in rows:
                self.assertTrue(all(type(v) is int and v>=0 for v in row))
                x,y,w,h,tx,ty,tw,ax,ay,aw=row
                self.assertTrue(x+w<=360 and y+h<=532 and tx+tw<=338 and ax+aw<=342 and ay+52<=522)
                self.assertTrue(tx+tw<=ax or ax+aw<=tx or ty+50<=ay or ay+64<=ty)
