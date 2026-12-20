import unittest

from server import figure_study
from server.canvas import Sketch
from server.tests.test_overview import brief


def commission():
    req = brief(freeCanvas=True,galleryIndex=8)
    req.outline.sketches = [
        Sketch(subject=f"먼 곳의 바람을 채집하는 방법 {i}", focus=[0,35,360,330],
               typeBox=[22,241,37],bar=[0,60,0,0,0,0,0], display=[2])
        for i in range(9)]
    return req


class FigureStudyTest(unittest.TestCase):
    def test_collapsed_input_still_varies_and_never_echoes_subject(self):
        req = commission()
        snapshots = []
        for index in range(9):
            req.galleryIndex = index
            snapshot = req.model_dump()
            hint = figure_study.guidance(req)
            self.assertEqual(snapshot,req.model_dump())
            self.assertEqual(hint,figure_study.guidance(req))
            self.assertNotIn("채집",hint)
            self.assertTrue(120 <= len(hint) < 400)
            snapshots.append(hint)
        self.assertEqual(len(set(snapshots)),9)

    def test_sketch_and_subject_control_predictions(self):
        req = commission()
        drafts = req.outline.sketches
        original = figure_study.profiles(req.text,drafts)
        drafts[0].subject = "같은 흐름을 다른 재질로"
        self.assertNotEqual(figure_study.profiles(req.text,drafts),original)
        changed = figure_study.profiles(req.text,drafts)
        for draft in drafts:
            draft.focus = [47,199,260,92]
            draft.typeBox = [40,5,33]
        self.assertNotEqual(figure_study.profiles(req.text,drafts),changed)
        self.assertEqual(set(figure_study.MODEL),{"n","mean","lower"})

    def test_no_extra_content_for_older_or_missing_studies(self):
        req = brief(freeCanvas=True,galleryIndex=0)
        self.assertEqual(figure_study.guidance(req),"")
        req = commission()
        req.galleryIndex = 10
        self.assertEqual(figure_study.guidance(req),"")
        req.galleryIndex = 0
        req.outline.sketches[0].focus = [0,-10**50,10**50,10**50]
        self.assertTrue(figure_study.guidance(req))
