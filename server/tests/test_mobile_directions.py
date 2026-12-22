import unittest
from types import SimpleNamespace

from server.mobile_directions import trained, recommend, rank, advise, direct_hint


class MobileDirectionsTest(unittest.TestCase):
    def test_data_has_only_numeric_geometry_and_design_tokens(self):
        m = trained()
        self.assertEqual(m["version"], 2)
        self.assertEqual(len(m["groups"]), 63)
        for group in m["groups"]:
            self.assertEqual(len(group["refs"]), 3)
            for ref in group["refs"]:
                self.assertEqual(len(ref["form"]["z"]), 12)
                self.assertIn(ref["form"]["menu"], ("float", "edge", "top"))
                self.assertGreaterEqual(ref["form"]["button"], 44)
                self.assertLessEqual(ref["form"]["head"], 34)
        self.assertFalse(rank("🖼️"))

    def test_direction_selection_and_repeatability(self):
        for text, key in (("식물 화분 물주기", "garden"), ("친구와 캠 스터디", "campus"),
                          ("독립서점에서 중고책 나눔", "book"), ("도자기 소성 유약 배합", "clay")):
            nine = recommend(text)
            self.assertEqual(nine[0]["key"], key)
            self.assertEqual(nine[:3], recommend(text, 3))
            self.assertEqual(len({ref["id"] for ref in nine}), 9)
            self.assertGreater(len({ref["family"] for ref in nine[:3]}), 1)
            self.assertIn("390px", direct_hint(nine[0]["id"]))

    def test_explicit_style_and_no_guide(self):
        prompt = direct_hint(17, "청록색 #0f766e, 18px 제목. 각진 모서리로 해줘")
        for part in ("#", "px/", "곡률", "버튼 높이"):
            self.assertNotIn(part, prompt)

    def test_server_protects_existing_directions_and_custom_palette(self):
        obj = SimpleNamespace(text="친구와 캠 스터디", surface="app", phase="plan",
                              galleryIndex=None, direction=None, projectPalette=None)
        initial = ("instructions", "brief", {})
        prompt, text, shape = advise(obj, initial)
        self.assertEqual((text, shape), initial[1:])
        self.assertEqual(prompt.count("버튼 높이"), 3)
        self.assertNotIn("campus", prompt)
        obj.phase, obj.showcase = "render", False
        self.assertIs(advise(obj, initial), initial)
        obj.showcase, obj.galleryIndex = True, 4
        obj.projectPalette = ["#FFFFFF", "#303030", "#101010"]
        prompt = advise(obj, initial)[0]
        self.assertNotIn("#", prompt)
        self.assertEqual(prompt.count("버튼 높이"), 1)
        obj.surface = "web"
        self.assertIs(advise(obj, initial), initial)
