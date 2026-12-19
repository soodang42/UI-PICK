import unittest

from server.designer_diversity import _MODEL, profile, profiles


class DesignerDiversityTests(unittest.TestCase):
    def test_nine_distinct_deterministic_directions(self):
        for brief in ("", "고래가 남긴 초음파 엽서", "Search for posts and photos", "지도에서 장소를 찾고 대화"):
            group = profiles(brief)
            self.assertEqual(sorted(p["id"] for p in group), list(range(9)))
            self.assertEqual(len({p["hint"] for p in group}), 9)
            self.assertEqual(group, [profile(i, brief) for i in range(9)])
            for p in group:
                for field in ("focusX", "focusY", "area", "toolsY", "density"):
                    self.assertTrue(0 <= p[field] <= 1)

    def test_prompt_affinity_and_long_input(self):
        self.assertNotEqual(profile(0, "지도 경로 기록")["id"], profile(0, "친구와 실시간 대화하기")["id"])
        for brief in ("payment", "camera", "statistics", "music"):
            self.assertEqual(profile(0, brief), profile(0, ("무 " * 14000)+brief))

    def test_hints_still_match_centroids(self):
        # Seeded KMeans labels may change when data or numerical libraries change.
        c = [dict(zip(_MODEL["fields"], row)) for row in _MODEL["centers"]]
        for k, field in enumerate(("asymmetry", "density", "controls", None, "icons", "type",
                                   "cap", "toolsY", "area")):
            if field:
                self.assertEqual(k, max(range(9), key=lambda i: c[i][field]))
        self.assertGreater(c[3]["media"], .5)
        self.assertGreater(c[3]["grid"], .65)
        self.assertGreater(c[8]["area"], .45)

    def test_independent_controls(self):
        self.assertTrue(_MODEL["enabled"])
        self.assertEqual(sum(_MODEL["counts"]), _MODEL["train"]["usable"])
        self.assertEqual(len({_MODEL[k]["sha256"] for k in ("train", "valid", "test")}), 3)
        for part in ("valid", "test"):
            for subset in ("all", "unseen"):
                row = _MODEL[part][subset]
                self.assertGreater(row["n"], 100)
                self.assertLess(row["nine"], row["three"])
                self.assertLess(row["three"], row["mean"])
                self.assertLess(row["model_loss"], row["baseline_loss"])
                self.assertGreater(row["model_top1"], row["baseline_top1"])
