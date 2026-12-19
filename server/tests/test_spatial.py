import unittest
from unittest.mock import patch

from server.spatial import MODEL, proposals


class SpatialTests(unittest.TestCase):
    def test_outputs_are_normalized_and_not_affected_by_extension(self):
        for surface in ("app", "web", "both"):
            for prompt in ("도시의 소리를 모으고 섞는 앱", "map with shopping cart", "🎹"):
                result = proposals(prompt, surface, 20)
                self.assertEqual(proposals(prompt, surface), result[:3])
                self.assertEqual(len({r["brief"].split(". ")[1] for r in result[:3]}), 3)
                self.assertEqual(len({(r["focusX"], r["focusY"], r["area"], r["toolsY"], r["density"])
                                      for r in result}), 20)
                for row in result:
                    for k in ("focusX", "focusY", "area", "toolsY", "density"):
                        self.assertTrue(0 < row[k] < 1)
                    self.assertNotIn(prompt, row["brief"])
        self.assertEqual(proposals("선택", "app", 0), [])

    def test_action_changes_geometry_with_same_noise(self):
        with patch("server.spatial.signals", return_value={"map", "capture"}):
            a = proposals("same seed", "app")
        with patch("server.spatial.signals", return_value={"checklist", "vote"}):
            b = proposals("same seed", "app")
        self.assertNotEqual(a[0]["area"], b[0]["area"])
        self.assertNotEqual(a[0]["toolsY"], b[0]["toolsY"])

    def test_artifact_and_held_out_metrics(self):
        metrics = MODEL["metrics"]
        self.assertEqual(sum(c["n"] for c in MODEL["components"]), metrics["train"]["usable"])
        self.assertEqual(len({split["sha256"] for split in metrics.values()}), 3)
        for test in (metrics["test"], metrics["test"]["new_combinations"]):
            self.assertLess(test["learned_nll"], test["prior_nll"])
            self.assertLess(test["learned_rmse"], test["mean_rmse"])
