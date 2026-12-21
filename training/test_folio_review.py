"""Numerical fixtures only. Run python -B -m training.test_folio_review."""

from copy import deepcopy
import json
import unittest

import numpy as np
from PIL import Image

from training.folio_review import _area, _edges, _nav, audit


def block(x, y, w, h, *, link=False, **kwargs):
    return {"kind": "button" if link else "text", "items": ["private target"] if link else [],
            "label": "private title", "plane": dict(x=x, y=y, w=w, h=h, **kwargs)}


def gallery(n):
    variant = {
        "canvas": {"height": 560, "nav": {"top": False, "height": 55,
                   "icons": [True]*3, "labels": [True]*3, "inline": [False]*3}},
        "pages": [{"name": "홈", "blocks": [
            block(20, 16, 320, 50, link=True, size=30, align="c"),
            block(20, 70, 320, 240, link=True, photo="art1"),
            block(20, 330, 300, 50, link=True, size=15, align="c"),
        ]}],
    }
    return {"idea": "private request", "plan": {"screens": [{"name": "private target"}]},
            "variants": [deepcopy(variant) for _ in range(n)]}


class TestAudit(unittest.TestCase):
    def test_duplicate_geometry_not_hidden_by_distinct_assets(self):
        data = gallery(9)
        for i, v in enumerate(data["variants"]):
            v["pages"][0]["blocks"][1]["plane"]["artwork"] = f"private image {i}"
        result = audit(data)
        self.assertNotIn("private", json.dumps(result, allow_nan=False))
        for n in (3, 6, 9):
            row = result["prefixes"][str(n)]
            self.assertEqual(row["leadSource"]["distinct"], n)
            self.assertEqual(row["layout"]["samePairs"], n*(n-1)//2)
            self.assertEqual(row["layout"]["distinct"], 1)
            self.assertEqual(row["medianTypeRatio"], 2)
            self.assertEqual(row["photoLinked"], n)
            self.assertIsNone(row["meanEdgeDistance"])
        self.assertFalse(result["complete"])
        self.assertEqual(result["screens"][0]["actionY"], 330)  # linked title excluded

    def test_network_completion_order_and_missing_slots(self):
        data = gallery(6)
        data.update(indices=[3, 0, 2, 5, 1, 4], captures=[1, 0], complete=False)
        data["variants"][0]["pages"][0]["blocks"][0]["plane"]["size"] = 39
        result = audit(data)
        self.assertEqual(result["screens"][3]["largestType"], 39)
        self.assertEqual(list(result["prefixes"]), ["3", "6"])
        data["indices"][0] = 7
        self.assertEqual(list(audit(data)["prefixes"]), ["3"])
        data["indices"][0] = 2
        with self.assertRaises(ValueError):
            audit(data)

    def test_no_media_and_independent_interactions(self):
        data = gallery(3)
        items = [v["pages"][0]["blocks"] for v in data["variants"]]
        del items[0][1]
        items[1][1] = block(10, 100, 180, 180, paths=["private outline"])
        items[1][2] = block(165, 520, 65, 65, link=True, icon="camera")
        items[2][1] = block(10, 100, 180, 180, photo="art1", radius=90)
        items[2][2]["items"] = ["unknown"]
        empty, vector, photo = audit(data)["screens"]
        self.assertEqual(empty["media"], "empty")
        self.assertEqual(empty["photoPct"], 0)
        self.assertEqual(vector["media"], "vector")
        self.assertEqual(vector["action"], "glyph")
        self.assertTrue(vector["actionPast540"])
        self.assertEqual(photo["media"], "round")
        self.assertEqual(photo["unverifiedButtons"], 1)
        self.assertFalse(photo["photoLinked"])
        self.assertFalse(photo["actionLinked"])

    def test_union_is_clipped_and_not_double_counted(self):
        self.assertEqual(_area([(-10, -50, 110, 100), (80, 10, 150, 150),
                                (80, 10, 150, 150), (350, 530, 480, 700)]),
                         110*100 + 70*140 - 30*90 + 100)
        self.assertEqual(_area([]), 0)

    def test_grayscale_edges_exclude_frame(self):
        field = np.zeros((612, 318), dtype=np.uint8)
        field[:20, :] = 255
        self.assertIsNone(_edges(Image.fromarray(field)))
        field[:, :100] = 128
        left = _edges(Image.fromarray(field))
        mirror = _edges(Image.fromarray(field[:, ::-1]))
        self.assertAlmostEqual(float(left.sum()), 1)
        self.assertAlmostEqual(float(abs(left-mirror).sum()), 2)

    def test_nav_presentation(self):
        nav = {"height": 52, "icons": [True]*3, "labels": [True]*3}
        self.assertEqual(_nav(nav), "bottom-stack")
        self.assertEqual(_nav(dict(nav, inline=[True]*3)), "bottom-inline")
        self.assertEqual(_nav(dict(nav, icons=[False]*3, top=True)), "top-text")
        self.assertEqual(_nav(dict(nav, labels=[False]*3)), "bottom-icon")


if __name__ == "__main__":
    unittest.main()
