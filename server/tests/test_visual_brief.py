import json
import unittest
from server.tests.fit_check import assert_fit
from pathlib import Path
from unittest.mock import patch

from server import visual_brief, home_craft
from server.composition import parse, prompt
from server.tests.test_canvas import example
from server.tests.test_overview import brief
from server.canvas_media import apply_photo
from training.visual_brief import fit, DATA

class VisualBriefTest(unittest.TestCase):
    def test_fit_has_no_project_lookup(self):
        model = fit(json.loads(DATA.read_text(encoding="utf8")))
        assert_fit(self, model, visual_brief.MODEL)
        self.assertEqual(set(model), {"n","mean","lower"})
        self.assertEqual(model["n"],18)

    def test_joint_variation_and_retries(self):
        families = [visual_brief.proposals(str(i)) for i in range(80)]
        self.assertEqual(families[0],visual_brief.proposals("0"))
        self.assertEqual(len({tuple(x) for family in families for x in family}),720)
        for family in families:
            self.assertEqual(len(family),9)
            for w,h,y,t,s,n,m in family:
                self.assertLessEqual(y+h/2,535)
                self.assertGreaterEqual(y-h/2,-1)
                self.assertLessEqual(w,360)
                self.assertLess(t,510)

    def test_renderer_sees_prior_and_runs_model(self):
        req=brief(freeCanvas=True,galleryIndex=5)
        text,data,_=prompt(req)
        self.assertEqual(json.loads(data)["studio"],visual_brief.study(req)[5])
        self.assertIn(home_craft.principles(), text)
        with patch("server.home_craft.direct",wraps=home_craft.direct) as refinement:
            parse(req,json.dumps(example()))
            refinement.assert_called_once()

    def test_alt_format_and_assets_already_drawn(self):
        req=brief(freeCanvas=True,avoid=["전안 @daily12 @sea8"])
        t=prompt(req)[0]
        self.assertNotIn("daily12=", t)
        self.assertNotIn("sea8=", t)
        self.assertIn("daily1=", t)
        p={"size":0,"paths":[],"icon":"","h":248,"w":332,"fill":"none"}
        self.assertEqual(apply_photo(p,"sea3@일몰:10:80",req),"일몰")
        self.assertEqual(p["photo"],"sea3")
        self.assertEqual(p["shade"],[10,80])
