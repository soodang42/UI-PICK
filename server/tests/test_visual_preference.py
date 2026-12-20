import json
import unittest
from unittest.mock import patch
from server import visual_preference as vp
from server.composition import parse,prompt
from server.contracts import Invalid
from server.tests.test_canvas import example
from server.tests.test_overview import brief
from server.tests.test_scene_relation import drawings


class VisualPreference(unittest.TestCase):
    def test_estimates_and_privacy(self):
        self.assertEqual(set(vp.MODEL),{'review','role'})
        self.assertEqual(set(vp.MODEL['review']),{'weights','bias'})
        self.assertEqual(vp.MODEL['role']['counts'],[23,41])
        self.assertLess(vp.label_probability(68),vp.label_probability(320))
        self.assertLess(vp.label_probability(320),1)
        with patch.dict(vp.MODEL,{'review':None}):
            without_feedback=vp.label_probability(225)
        self.assertGreater(vp.label_probability(225),without_feedback)

    def test_label_choice_and_explicit_override(self):
        req=brief(freeCanvas=True,galleryIndex=2)
        req.outline.sketches=drawings()
        req.outline.sketches[2].snapshot='날씨 5회 관측'
        self.assertNotIn('control',prompt(req)[2]['required'])
        self.assertEqual(prompt(req),prompt(req))
        req.text+=' 전용 조작부'
        self.assertIn('control',prompt(req)[2]['required'])
        req.text='텍스트만'
        self.assertNotIn('control',prompt(req)[2]['required'])

    def test_no_extra_model_calls_or_permanent_veto(self):
        req=brief(freeCanvas=True,galleryIndex=0)
        req.outline.sketches=drawings()
        v=json.dumps(example())
        with patch('server.canvas.visibility_model.obscured',return_value=True) as guard:
            with self.assertRaisesRegex(Invalid,'missing_layout'):
                parse(req,v)
            req.repair=1
            self.assertIn('design',parse(req,v))
            guard.assert_called_once()
