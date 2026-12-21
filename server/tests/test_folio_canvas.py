"""Offline scene contracts for independently editable artwork and layer counts."""

import json
import unittest
from unittest.mock import patch

from server.composition import parse, prompt
from server.contracts import Invalid
from server.tests.test_canvas import example
from server.tests.test_folio import request
from server.tests.test_overview import brief


def blocks(req, scene):
    return parse(req, json.dumps(scene))["design"]["variants"][0]["pages"][0]["blocks"]


def scene_with_picture():
    scene = example()
    scene["picture"] = dict(box=[0, 280, 360, 216], radius=12, shade=[0, 0], label="풍경", to="관측")
    return scene


def add_marker(scene, label):
    scene["layers"].append(dict(scene["layers"][0], box=[236, 48, 100, 100], size=0, label=label))


class TestFolioCanvas(unittest.TestCase):
    def test_provider_layer_limit_matches_final_editable_block_limit(self):
        for kind in ("picture", "print", "text"):
            with self.subTest(kind=kind):
                req = request(3, artContact=None, printArt=kind == "print")
                if kind != "picture":
                    req.outline.sketches[3].asset = ""
                schema = prompt(req)[2]
                limit = schema["properties"]["layers"]["maxItems"]
                self.assertEqual(limit, 64 if kind == "text" else 63)
                scene = scene_with_picture() if kind == "picture" else example()
                if kind == "print":
                    scene["print"] = dict(
                        box=[0, 280, 360, 216], radius=12, shade=[0, 0], to="관측",
                        paper="#004466", light="#feeebb",
                        technique=schema["properties"]["print"]["properties"]["technique"]["enum"][0],
                        marks=["#118822|none|0|M0 0L0 20L30 11Z"] * 6,
                    )
                for i in range(limit - len(scene["layers"])):
                    scene["layers"].append(dict(
                        scene["layers"][0], box=[240 + i % 8 * 12, 40 + i // 8 * 12, 6, 6],
                        size=0, fill="#113344", label="눈금",
                    ))
                self.assertEqual(len(blocks(req, scene)), 64)
                scene["layers"].append(scene["layers"][-1])
                with self.assertRaises(Invalid):
                    blocks(req, scene)

    def test_legacy_control_and_print_each_reserve_one_block(self):
        req = request(artContact=None, printArt=True)
        req.outline.sketches[0].beat = None
        relation = [10, 50, 320, 220, 22, 12, 230, 20, 318, 154]
        with patch("server.scene_relation.advice", return_value=relation), \
             patch("server.visual_preference.graphic_needed", return_value=True):
            schema = prompt(req)[2]
        self.assertTrue({"control", "print"}.issubset(schema["required"]))
        self.assertEqual(schema["properties"]["layers"]["maxItems"], 62)

    def test_legacy_label_cannot_add_or_replace_a_folio_picture(self):
        for req, key, marker in [
            (request(4), "daily5", "풍경@sea2:0:80"),
            (request(4, projectPalette=["#224466", "#ffffff", "#441144"]), "art5", "art1@풍경"),
        ]:
            with self.subTest(key=key):
                scene = scene_with_picture()
                add_marker(scene, marker)
                result = blocks(req, scene)
                self.assertEqual([b["plane"]["photo"] for b in result if "photo" in b["plane"]], [key])
                self.assertEqual(result[0]["items"], ["관측"])

    def test_unassigned_folio_cannot_select_photos_but_legacy_scenes_still_can(self):
        scene = example()
        add_marker(scene, "풍경@daily3:0:80")
        req = request(artContact=None)
        req.outline.sketches[0].asset = ""
        self.assertFalse(any("photo" in b["plane"] for b in blocks(req, scene)))
        original = blocks(brief(freeCanvas=True), scene)[-1]
        self.assertEqual(original["plane"]["photo"], "daily3")
        self.assertEqual(original["plane"]["shade"], [0, 80])
        self.assertEqual(original["label"], "풍경")
