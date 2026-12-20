"""Offline checks for placement inference and reconciled learned controls."""

from unittest import TestCase
from unittest.mock import patch
from copy import deepcopy
from server.tests.test_scene_relation import drawings, brief
from server import placement_signals as signals, scene_relation as scene, composition
import json


class PlacementInference(TestCase):
    def test_only_a_reviewed_model_is_used(self):
        self.assertIsNotNone(signals.model())
        sketches = drawings()
        original = scene.propose("fixed", sketches)
        with patch.object(signals, "model", return_value=None):
            self.assertEqual(scene.calibrated("fixed", sketches), original)
        self.assertTrue(scene.with_art(sketches[0]))
        sketches[0].art = "없음"
        self.assertFalse(scene.with_art(sketches[0]))

    def test_stable_plans_with_no_loss_of_gallery_separation(self):
        sketches = drawings()
        for i, s in enumerate(sketches):
            s.focus = [12 * i, 20 + 18 * i, 340 - 14 * i, 210 + 14 * i]
            s.typeBox = [22, 42 + 43 * i, 28 + i]
            s.snapshot = str(17 - i)
        sketches[6].art = "none"
        before = deepcopy(sketches)
        for seed in range(12):
            original = scene.propose(str(seed), sketches)
            chosen = scene.calibrated(str(seed), sketches)
            self.assertEqual(9, len(chosen))
            self.assertEqual(original[6], chosen[6])
            floor = scene.spread(sketches, original)
            self.assertEqual(len(floor), 9)
            for value, bound in zip(scene.spread(sketches, chosen), floor, strict=True):
                self.assertGreaterEqual(value, bound)
        self.assertEqual(before, sketches)

    def test_real_prompt_uses_one_geometry_for_both_sources(self):
        request = brief(galleryIndex=1)
        request.outline.sketches = drawings()
        request.outline.studies = [s.subject for s in request.outline.sketches]
        self.assertTrue(composition.canvas.drawing(request))
        self.assertFalse(request.freeCanvas)
        sizes = set()
        for i in range(9):
            request.galleryIndex = i
            data = json.loads(composition.prompt(request)[1])
            x, y, w, h = data["interaction"]
            profile = data["visualProfile"]
            sizes.add(h)
            self.assertEqual(w, profile["동작폭"])
            self.assertEqual(h, profile["동작"][1])
            self.assertLessEqual(2 * profile["동작모서리"], h)
            self.assertTrue(10 <= y and y + h <= 522)
            self.assertEqual(w >= 260, profile["동작"][3] == "넓게")
            self.assertEqual([x, w], [scene.advice(request, i)[j] for j in (7, 9)])
        self.assertGreater(len(sizes), 1)

    def test_avoid_growth_inside_title_gap_or_on_user_preferences(self):
        row = (0, 0, 340, 180, 20, 156, 182, 20, 200, 302)
        profile = {"동작폭": 147, "동작": ["fill", 62, 17, "가운데", "label"], "동작모서리": 30}
        result = scene.interaction(row, 32, profile)
        self.assertEqual(result, [20, 200, 302, 52])
        self.assertEqual(profile["동작"][1], 52)
        self.assertEqual(profile["동작폭"], 302)
        self.assertLessEqual(profile["동작모서리"], 26)
        for item in ({}, {"동작모서리": 24}, None):
            saved = deepcopy(item)
            self.assertEqual(scene.interaction(row, 32, item), [20, 200, 302, 52])
            self.assertEqual(item, saved)
