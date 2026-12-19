from importlib.util import find_spec
import math
import unittest

from server.dock import MODEL, predict


class DockEstimateTests(unittest.TestCase):
    def test_unknown_uses_training_mean(self):
        self.assertEqual(predict(""), dict(zip(MODEL["targets"], MODEL["prior"])))
        self.assertEqual(predict("⋆⋆⋆"), predict(""))

    def test_action_conditioning_and_normalization(self):
        a = predict("지도 검색")
        b = predict("카메라로 사진을 촬영해 보관함에 저장")
        self.assertNotEqual(a, b)
        self.assertEqual(a, predict("search map"))
        self.assertEqual(a, predict("search search map"))
        for prediction in (a, b, predict(" ".join(MODEL["actions"]))):
            self.assertEqual(set(prediction), {"density", "span", "labels", "emphasis"})
            self.assertTrue(all(math.isfinite(v) and 0 <= v <= 1 for v in prediction.values()))

    def test_consistency_of_export(self):
        self.assertEqual(MODEL["schema"], "dock-v1")
        for row in MODEL["weights"]:
            self.assertEqual(len(row), len(MODEL["actions"]))
        for split in MODEL["metrics"].values():
            self.assertEqual(sum(split["counts"]), split["usable"])
            self.assertLessEqual(split["with_action"], split["usable"])
        train = MODEL["metrics"]["train"]
        self.assertAlmostEqual(train["positives"][0]/train["usable"], predict("")["labels"], places=6)


@unittest.skipUnless(find_spec("sklearn"), "requires the training environment")
class DockAnnotationTests(unittest.TestCase):
    def test_application_strip_and_system_bar(self):
        from training.dock import extract
        row = ("PICTOGRAM search 120 180 848 882, TEXT search 100 200 885 908, "
               "PICTOGRAM map 450 550 845 882, LABEL map 440 560 885 908, "
               "PICTOGRAM save 820 880 848 882")
        _, features = extract("NAVIGATION_BAR 0 999 830 930 (" + row + ")")
        self.assertEqual(features, [0, 700/999, 1, 1])
        self.assertIsNone(extract(row))
        self.assertIsNone(extract("NAVIGATION_BAR 0 999 936 999 (PICTOGRAM 190 250 945 985, "
                                  "PICTOGRAM 470 530 945 985, PICTOGRAM 750 810 945 985)"))

    def test_misaligned_and_short_rows(self):
        from training.dock import extract
        prefix = "TOOLBAR 0 999 805 932 (BUTTON 0 300 840 900, BUTTON 350 650 840 900"
        self.assertIsNone(extract(prefix + ")"))
        self.assertIsNone(extract(prefix + ", BUTTON 700 990 806 835)"))
        self.assertEqual(extract(prefix + ", BUTTON 700 990 840 900)")[1][2:], [0, 0])
