import json
import unittest
from types import SimpleNamespace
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
        self.assertEqual(json.loads(data)['interaction'],[*a[4][-3:],52])
        req.text='같은 레이아웃으로 상단 고정'
        self.assertNotIn('interaction',json.loads(prompt(req)[1]))
        req.text='다른 주제'
        req.outline.sketches[4].art='none'
        self.assertIsNone(scene.advice(req,4))
        self.assertIsNone(scene.advice(req,10**10))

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
