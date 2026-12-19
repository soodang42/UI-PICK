"""Offline regression tests. No CSV, web page, rating or project data required."""
import json
import unittest

from PIL import Image
from learning.concepts.geometry import structure_from_boxes
from training import appearance, elements
from training.visual_data import ROOT, HASHES
from training.visual_features import boxes


class DesignTests(unittest.TestCase):
    def test_unrated_geometry_and_per_screen_votes(self):
        ids, layouts = set(), set()

        def row(key, annotation):
            return {"screen_id": key, "screen_annotation": annotation}

        a = "BUTTON 100 300 100 200, BUTTON 700 900 100 200, TOOLBAR 0 999 5 85"
        b = "TEXT title 20 400 10 70"
        data, groups, _, report = elements.samples([row("a", a), row("b", b)], ids, layouts)
        self.assertEqual((report["screens"], report["boxes"]), (2, 4))
        self.assertEqual(sum(groups.values()), 2)
        self.assertEqual(data["BUTTON"][0][0], (.2, .15, .2, .1))
        self.assertEqual(sum(x[1] for x in data["BUTTON"]), 1.)
        self.assertIn("TOOLBAR", data)
        _, _, _, counts = elements.samples([row("a", b), row("c", a)], ids, layouts)
        self.assertEqual(counts["duplicate_id"], 1)
        self.assertEqual(counts["duplicate_layout"], 1)

    def test_shared_structure_rules_and_spacing(self):
        cases = {
            "grid": ("IMAGE 10 210 200 300, IMAGE 240 440 200 300, "
                     "IMAGE 10 210 400 500, IMAGE 240 440 400 500"),
            "story": "LIST_ITEM 10 900 100 200, LIST_ITEM 10 900 220 320, LIST_ITEM 10 900 340 440",
            "pulse": "TEXT_INPUT 80 890 200 280",
            "folio": "IMAGE 50 950 100 700",
        }
        for key, text in cases.items():
            self.assertEqual(structure_from_boxes(boxes(text)), key)
        self.assertEqual(elements.spacing(boxes(cases["story"])), (.01, .02))

    def test_asset_filter_and_tone_features(self):
        for markup in ("<img src='p'>", "<script>", "<iframe>", "URL(foo)", "@import 'x'", "https://x"):
            self.assertRegex(markup, appearance.ASSET)
        self.assertNotRegex("<main>Text</main>", appearance.ASSET)
        white, hue, digest = appearance.measure(Image.new("RGB", (120, 120), "white"))
        red, dominant, other = appearance.measure(Image.new("RGB", (120, 120), "red"))
        self.assertEqual(len(white), 16)
        self.assertEqual((hue, dominant), (-1, 0))
        self.assertNotEqual(digest, other)
        self.assertAlmostEqual(white[0], 1)
        self.assertAlmostEqual(white[1], 0)
        self.assertAlmostEqual(red[3], 1)

    def test_unrated_artifact_consistency(self):
        data = json.loads((ROOT/"server/design_reference.json").read_text(encoding="utf8"))
        report = json.loads((ROOT/"training/design_metrics.json").read_text(encoding="utf8"))
        self.assertEqual(report["elements"]["sha256"], {s: HASHES[s] for s in ("train", "valid", "test")})
        self.assertEqual(report["appearance"]["sha256"], appearance.SHA256)
        self.assertNotIn("uicrit", json.dumps(data).lower())
        self.assertEqual(sum(x["count"] for x in data["tones"]), report["appearance"]["train"])
        self.assertEqual(sum(x["screens"] for x in data["structures"].values()),
                         report["elements"]["train"]["screens"])
        self.assertEqual(sum(x["boxes"] for x in data["kinds"].values()), report["elements"]["train"]["boxes"])
        for row in data["tones"]:
            self.assertEqual(len(row["hue_counts"]), 12)
            self.assertLessEqual(sum(row["hue_counts"]), row["count"])
            self.assertTrue(all(k in row for k in appearance.FIELDS))
        for item in data["kinds"].values():
            self.assertEqual(sum(f["screens"] for f in item["families"].values()), item["screens"])
            for f in item["families"].values():
                x, y, w, h = item["modes"][f["mode"]]
                self.assertTrue(0 < w <= 1 and 0 < h <= 1)
                self.assertTrue(w/2-.0001 <= x <= 1-w/2+.0001)
                self.assertTrue(h/2-.0001 <= y <= 1-h/2+.0001)
